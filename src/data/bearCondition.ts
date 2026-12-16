import type { Season } from '../types/common'
import type { AnnualEnvironment } from '../types/environment'
import { trialEventParameters } from './eventParameters'
import type { EventParameters } from './eventParameters'
import { trialInitialConfig } from './initialProfile'

export interface BearConditionConfig {
  readonly minPoints: number
  readonly maxPoints: number
  readonly base: Readonly<Record<Season, number>>
  readonly food: Readonly<Record<AnnualEnvironment['food'], number>>
  readonly mast: Readonly<Record<AnnualEnvironment['mast'], number>>
  readonly winter: Readonly<Record<AnnualEnvironment['winter'], number>>
  readonly springBelow: number
  readonly springBonus: number
  readonly orphanChange: number
  readonly health: {
    readonly declineBelow: number
    readonly recoverFrom: number
    readonly decline: number
    readonly recovery: number
  }
  readonly care: { readonly nutrition: number; readonly health: number }
  readonly zoo: { readonly target: number; readonly maxStep: number; readonly health: number }
  readonly parameters: EventParameters
}

// ゲーム上の暫定案。出生時の点数と上下限はP06の初期設定で管理する。
export const trialBearConditionConfig: BearConditionConfig = {
  minPoints: trialInitialConfig.minPoints,
  maxPoints: trialInitialConfig.maxPoints,
  // P13・P14
  base: { 春: 4, 夏: -4, 秋: 20, 冬: -20 },
  food: { 多: 4, 並: 0, 少: -4 },
  mast: { 豊: 12, 並: 0, 凶: -12 },
  winter: { 通常: 0, 厳しい: -4 },
  // P15・P16
  springBelow: 50,
  springBonus: 4,
  orphanChange: -8,
  health: { declineBelow: 30, recoverFrom: 50, decline: -6, recovery: 2 },
  // P17・P18はイベント定義と同じ参照キーを使う
  parameters: trialEventParameters,
  // P19
  care: { nutrition: 8, health: 10 },
  zoo: { target: 70, maxStep: 5, health: 3 },
}
