import type { EventParameters } from '../data/eventParameters'
import type { ParameterRef } from '../types/common'
import type { NumericRange } from '../types/event'
import type { ParameterEntry, WeightedOption } from '../types/parameter'
import { validateProbability } from './random'

export function eventNumber(id: string): number {
  const n = Number(id.slice(1))
  if (
    !/^E[0-9]{2,}$/.test(id) ||
    !Number.isSafeInteger(n) ||
    n < 1 ||
    String(n).padStart(2, '0') !== id.slice(1)
  ) {
    throw new Error(`イベントIDが不正です: ${id}`)
  }
  return n
}

// 暫定案を使うモードでも、未確定の値や目標を代用しない。
function readSetting(
  parameters: EventParameters,
  ref: ParameterRef,
  kind: ParameterEntry['kind'],
  unit: string,
) {
  const entry = parameters.entries[ref]
  if (!/^P[0-9]{2,}\.[A-Za-z]\w*$/.test(ref) || !entry) throw new Error(`設定がありません: ${ref}`)
  if (entry.kind !== kind || entry.unit !== unit)
    throw new Error(`${ref} は ${kind}（${unit}）が必要です`)
  if (entry.status === '確定') return entry.value
  if (entry.status === '暫定' && parameters.useTrial) return entry.candidate
  throw new Error(`使用できる設定値がありません: ${ref}`)
}

export function readParameter(
  parameters: EventParameters,
  ref: ParameterRef,
  kind: '重み' | '倍率' | '閾値' | '数量' | '点数' | '確率',
  unit: string,
): number {
  const value = readSetting(parameters, ref, kind, unit)
  if (typeof value !== 'number') throw new RangeError(`設定値が不正です: ${ref}`)
  if (kind === '確率') {
    validateProbability(value)
    return value
  }
  if (
    !Number.isFinite(value) ||
    (kind !== '点数' && value < 0) ||
    (kind !== '重み' && kind !== '倍率' && !Number.isSafeInteger(value))
  ) {
    throw new RangeError(`設定値が不正です: ${ref}`)
  }
  return value
}

// 設定表と結果定義のキー・順序が一致したときだけ、同じ位置の重みを使う。
export function readChoiceWeights(
  parameters: EventParameters,
  ref: ParameterRef,
  keys: readonly string[],
): readonly WeightedOption[] {
  const weights = readSetting(parameters, ref, '順序付き選択肢', '相対値')
  if (
    !Array.isArray(weights) ||
    weights.length !== keys.length ||
    new Set(keys).size !== keys.length ||
    keys.some((key, index) => !key.trim() || weights[index]?.key !== key)
  ) {
    throw new Error(`選択肢のキーまたは順序が不正です: ${ref}`)
  }
  return weights
}

type Unit = '歳' | '点' | '回' | '季節'

export function resolveRange(parameters: EventParameters, range: NumericRange, unit: Unit) {
  function boundary(value?: number | ParameterRef) {
    if (value === undefined) return undefined
    if (typeof value === 'string') return readParameter(parameters, value, '閾値', unit)
    if (!Number.isSafeInteger(value) || value < 0) throw new RangeError(`境界が不正です（${unit}）`)
    return value
  }
  if (Object.keys(range).some((key) => key !== 'gte' && key !== 'lt')) {
    throw new Error('範囲はgteまたはltで指定してください')
  }
  const gte = boundary(range.gte)
  const lt = boundary(range.lt)
  if (gte === undefined) {
    if (lt === undefined) throw new RangeError('範囲の境界が必要です')
    return { lt }
  }
  if (lt !== undefined && gte >= lt) throw new RangeError('下限は上限未満にしてください')
  return { gte, lt }
}
