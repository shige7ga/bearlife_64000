import type { ParameterRef } from '../types/common'
import type { ParameterEntry } from '../types/parameter'

// 台帳から抽選用に選んだ数値だけを渡す。未確定・目標の行には実行値を持たせない。
type Setting = Pick<ParameterEntry, 'kind' | 'unit'> &
  (
    | { readonly status: '確定'; readonly value: number }
    | { readonly status: '暫定'; readonly candidate: number }
    | { readonly status: '未確定' | '目標' }
  )

export interface EventParameters {
  readonly useTrial: boolean
  readonly entries: Readonly<Partial<Record<ParameterRef, Setting>>>
}

// P20〜23のゲーム上の仮定。試作の呼び出し元が明示的に選ぶ。
export const trialEventParameters: EventParameters = {
  useTrial: true,
  entries: {
    'P20.excludeSeasons': { kind: '数量', unit: '季節', status: '暫定', candidate: 1 },
    'P20.quietWeight': { kind: '重み', unit: '相対値', status: '暫定', candidate: 4 },
    'P21.E05': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E06': { kind: '重み', unit: '相対値', status: '暫定', candidate: 3 },
    'P21.E08': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E09': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P22.E32': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.5 },
    'P22.poorMastFactor': { kind: '倍率', unit: '倍', status: '暫定', candidate: 2 },
    'P23.displayAfter': { kind: '閾値', unit: '季節', status: '暫定', candidate: 2 },
  },
}
