import type { Sex } from '../types/common'
import type { WeightedOption } from '../types/parameter'
import { trialBirthplace } from './regions'
import type { Birthplace } from './regions'

// 台帳から今回の生成に使う項目だけを取り出した設定。調査資料・理由・調整幅は
// docs/simulation-parameters.md の各P番号で管理する。
export interface InitialProfileConfig {
  readonly parameterVersion: string
  readonly birthplace: Birthplace
  readonly birthT: 0
  readonly sexWeights: readonly (WeightedOption & { readonly key: Sex })[]
  readonly litterWeights: readonly WeightedOption[]
  readonly minPoints: number
  readonly maxPoints: number
  readonly nutrition: number
  readonly health: number
  readonly nearVillageChance: number
  readonly trappingAreaChance: number
}

// すべて「暫定」「ゲーム上の仮定」。この設定を明示して試作する場合のみ使う。
export const trialInitialConfig: InitialProfileConfig = {
  parameterVersion: 'birth-trial-v1',
  birthT: 0, // P03
  birthplace: trialBirthplace, // P04
  sexWeights: [
    { key: 'オス', weight: 1 },
    { key: 'メス', weight: 1 },
  ],
  // P05 主人公の出生時。母の一腹の重みとは区別する。
  litterWeights: [
    { key: '1', weight: 45 },
    { key: '2', weight: 100 },
    { key: '3', weight: 15 },
  ],
  // P06
  minPoints: 0,
  maxPoints: 100,
  nutrition: 60,
  health: 80,
  // P10
  nearVillageChance: 0.4,
  trappingAreaChance: 0.2,
}
