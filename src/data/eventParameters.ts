import type { NonEmptyList, ParameterRef } from '../types/common'
import type { ParameterEntry, WeightedOption } from '../types/parameter'

// 台帳から抽選・状態更新に使う値を選ぶ。未確定・目標の行には実行値を持たせない。
type Decision<T> =
  | { readonly status: '確定'; readonly value: T }
  | { readonly status: '暫定'; readonly candidate: T }
  | { readonly status: '未確定' | '目標' }

type Numeric = Exclude<ParameterEntry, { kind: '順序付き選択肢' | '設定' }>
type Setting =
  | (Pick<Numeric, 'kind' | 'unit'> & Decision<number>)
  | ({ readonly kind: '順序付き選択肢'; readonly unit: '相対値' } & Decision<
      NonEmptyList<WeightedOption>
    >)

export interface EventParameters {
  readonly useTrial: boolean
  readonly entries: Readonly<Partial<Record<ParameterRef, Setting>>>
}

// P05・P17・P18・P20〜31のゲーム上の仮定。試作の呼び出し元が明示的に選ぶ。
export const trialEventParameters: EventParameters = {
  useTrial: true,
  entries: {
    // 主人公が産む一腹の重み。出生時の本人を含む同腹数とは別の分布を使う。
    'P05.oneCub': { kind: '重み', unit: '相対値', status: '暫定', candidate: 45 },
    'P05.twoCubs': { kind: '重み', unit: '相対値', status: '暫定', candidate: 50 },
    'P05.threeCubs': { kind: '重み', unit: '相対値', status: '暫定', candidate: 5 },
    'P17.forageBelow': { kind: '閾値', unit: '点', status: '暫定', candidate: 70 },
    'P17.forageGain': { kind: '点数', unit: '点', status: '暫定', candidate: 4 },
    'P17.search': {
      kind: '順序付き選択肢',
      unit: '相対値',
      status: '暫定',
      candidate: [
        { key: 'alternative', weight: 1 },
        { key: 'explore', weight: 1 },
      ],
    },
    'P17.alternativeGain': { kind: '点数', unit: '点', status: '暫定', candidate: 6 },
    'P17.exploreGain': { kind: '点数', unit: '点', status: '暫定', candidate: 0 },
    'P18.injury': {
      kind: '順序付き選択肢',
      unit: '相対値',
      status: '暫定',
      candidate: [
        { key: 'accident', weight: 1 },
        { key: 'illness', weight: 1 },
      ],
    },
    'P18.healthLoss': { kind: '点数', unit: '点', status: '暫定', candidate: -24 },
    'P18.lowReserveBelow': { kind: '閾値', unit: '点', status: '暫定', candidate: 50 },
    'P20.excludeSeasons': { kind: '数量', unit: '季節', status: '暫定', candidate: 1 },
    'P20.quietWeight': { kind: '重み', unit: '相対値', status: '暫定', candidate: 4 },
    'P21.E05': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E06': { kind: '重み', unit: '相対値', status: '暫定', candidate: 3 },
    'P21.E07': { kind: '重み', unit: '相対値', status: '暫定', candidate: 3 },
    'P21.E08': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E09': { kind: '重み', unit: '相対値', status: '暫定', candidate: 6 },
    'P21.E14': { kind: '重み', unit: '相対値', status: '暫定', candidate: 10 },
    'P22.E17': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.2 },
    'P22.E20': { kind: '重み', unit: '相対値', status: '暫定', candidate: 1 },
    'P22.E23': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.2 },
    'P22.E25': { kind: '重み', unit: '相対値', status: '暫定', candidate: 1 },
    'P22.E26': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.2 },
    'P22.E31': { kind: '重み', unit: '相対値', status: '暫定', candidate: 1 },
    'P22.E32': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.5 },
    'P22.poorMastFactor': { kind: '倍率', unit: '倍', status: '暫定', candidate: 2 },
    'P23.E27': { kind: '重み', unit: '相対値', status: '暫定', candidate: 5 },
    'P23.E28': { kind: '重み', unit: '相対値', status: '暫定', candidate: 0.2 },
    'P23.displayAfter': { kind: '閾値', unit: '季節', status: '暫定', candidate: 2 },
    'P24.minCondition': { kind: '閾値', unit: '点', status: '暫定', candidate: 40 },
    'P24.matingChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.75 },
    'P25.minNutrition': { kind: '閾値', unit: '点', status: '暫定', candidate: 55 },
    'P25.minHealth': { kind: '閾値', unit: '点', status: '暫定', candidate: 40 },
    'P25.implantationChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.8 },
    'P26.minCondition': { kind: '閾値', unit: '点', status: '暫定', candidate: 30 },
    'P26.birthChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.85 },
    'P27.lossChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.04 },
    'P28.captureChance': { kind: '確率', unit: '0〜1', status: '暫定', candidate: 0.2 },
    'P29.healthBelow': { kind: '閾値', unit: '点', status: '暫定', candidate: 60 },
    'P30.disposition': {
      kind: '順序付き選択肢',
      unit: '相対値',
      status: '暫定',
      candidate: [
        { key: 'release', weight: 6 },
        { key: 'care', weight: 1 },
        { key: 'death', weight: 3 },
      ],
    },
    'P31.minSeasons': { kind: '数量', unit: '季節', status: '暫定', candidate: 1 },
    'P31.minHealth': { kind: '閾値', unit: '点', status: '暫定', candidate: 60 },
    'P31.destinations': {
      kind: '順序付き選択肢',
      unit: '相対値',
      status: '暫定',
      candidate: [
        { key: 'wild', weight: 9 },
        { key: 'zoo', weight: 1 },
      ],
    },
  },
}
