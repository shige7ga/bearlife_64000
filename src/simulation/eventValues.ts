import type { EventParameters } from '../data/eventParameters'
import type { ParameterRef } from '../types/common'
import type { NumericRange } from '../types/event'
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
export function readParameter(
  parameters: EventParameters,
  ref: ParameterRef,
  kind: '重み' | '倍率' | '閾値' | '数量' | '点数' | '確率',
  unit: string,
): number {
  const entry = parameters.entries[ref]
  if (!/^P[0-9]{2,}\.[A-Za-z]\w*$/.test(ref) || !entry) throw new Error(`設定がありません: ${ref}`)
  if (entry.kind !== kind || entry.unit !== unit)
    throw new Error(`${ref} は ${kind}（${unit}）が必要です`)
  let value: number
  if (entry.status === '確定') value = entry.value
  else if (entry.status === '暫定' && parameters.useTrial) value = entry.candidate
  else throw new Error(`使用できる設定値がありません: ${ref}`)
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
