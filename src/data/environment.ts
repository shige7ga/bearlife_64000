import type { Settlement } from '../types/bear'
import type { Sex } from '../types/common'
import type { AnnualEnvironment } from '../types/environment'
import type { WeightedOption } from '../types/parameter'

type Weights<Key extends string> = readonly (WeightedOption & { readonly key: Key })[]

export interface EnvironmentConfig {
  readonly settlementAge: number
  readonly settlementWeights: Readonly<Record<Sex, Weights<Exclude<Settlement, '未判定'>>>>
  readonly attractantChance: number
  readonly foodWeights: Weights<AnnualEnvironment['food']>
  readonly mastWeights: Weights<AnnualEnvironment['mast']>
  readonly harshWinterChance: number
}

// ゲーム上の暫定案。新しい森の周辺条件（P10）は出生時の設定を共有する。
export const trialEnvironmentConfig: EnvironmentConfig = {
  // P07
  settlementAge: 3,
  settlementWeights: {
    オス: [
      { key: '遠くに定着', weight: 7 },
      { key: '近くに定着', weight: 3 },
    ],
    メス: [
      { key: '遠くに定着', weight: 3 },
      { key: '近くに定着', weight: 7 },
    ],
  },
  attractantChance: 0.5, // P11
  // P12
  foodWeights: [
    { key: '多', weight: 1 },
    { key: '並', weight: 3 },
    { key: '少', weight: 1 },
  ],
  mastWeights: [
    { key: '豊', weight: 1 },
    { key: '並', weight: 3 },
    { key: '凶', weight: 1 },
  ],
  harshWinterChance: 0.2, // P13
}
