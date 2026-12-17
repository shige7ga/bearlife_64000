import type { ParameterRef } from '../types/common'
import type { ParameterEntry } from '../types/parameter'

// 台帳から抽選・状態更新に使う数値を選ぶ。未確定・目標の行には実行値を持たせない。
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

// P05・P17・P18・P20〜27のゲーム上の仮定。試作の呼び出し元が明示的に選ぶ。
export const trialEventParameters: EventParameters = {
  useTrial: true,
  entries: {
    // 主人公が産む一腹の重み。出生時の本人を含む同腹数とは別の分布を使う。
    'P05.oneCub': { kind: '重み', unit: '相対値', status: '暫定', candidate: 45 },
    'P05.twoCubs': { kind: '重み', unit: '相対値', status: '暫定', candidate: 50 },
    'P05.threeCubs': { kind: '重み', unit: '相対値', status: '暫定', candidate: 5 },
    'P17.forageBelow': { kind: '閾値', unit: '点', status: '暫定', candidate: 70 },
    'P17.forageGain': { kind: '点数', unit: '点', status: '暫定', candidate: 4 },
    'P17.alternativeGain': { kind: '点数', unit: '点', status: '暫定', candidate: 6 },
    'P17.exploreGain': { kind: '点数', unit: '点', status: '暫定', candidate: 0 },
    'P18.healthLoss': { kind: '点数', unit: '点', status: '暫定', candidate: -24 },
    'P18.lowReserveBelow': { kind: '閾値', unit: '点', status: '暫定', candidate: 50 },
    'P20.excludeSeasons': { kind: '数量', unit: '季節', status: '暫定', candidate: 1 },
    'P20.quietWeight': { kind: '重み', unit: '相対値', status: '暫定', candidate: 4 },
    'P21.E05': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E06': { kind: '重み', unit: '相対値', status: '暫定', candidate: 3 },
    'P21.E08': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E09': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E14': { kind: '重み', unit: '相対値', status: '暫定', candidate: 10 },
    'P22.E32': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.5 },
    'P22.poorMastFactor': { kind: '倍率', unit: '倍', status: '暫定', candidate: 2 },
    'P23.displayAfter': { kind: '閾値', unit: '季節', status: '暫定', candidate: 2 },
    'P24.minCondition': { kind: '閾値', unit: '点', status: '暫定', candidate: 40 },
    'P24.matingChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.75 },
    'P25.minNutrition': { kind: '閾値', unit: '点', status: '暫定', candidate: 55 },
    'P25.minHealth': { kind: '閾値', unit: '点', status: '暫定', candidate: 40 },
    'P25.implantationChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.8 },
    'P26.minCondition': { kind: '閾値', unit: '点', status: '暫定', candidate: 30 },
    'P26.birthChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.85 },
    'P27.lossChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.04 },
  },
}
