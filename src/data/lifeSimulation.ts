import type { LotteryConfig } from '../simulation/eventLottery'
import type { Facility } from '../types/environment'
import { trialBearConditionConfig } from './bearCondition'
import type { BearConditionConfig } from './bearCondition'
import { trialEnvironmentConfig } from './environment'
import type { EnvironmentConfig } from './environment'
import { trialLottery } from './events'
import { trialGrowthConfig } from './growth'
import type { GrowthConfig } from './growth'
import { trialInitialConfig } from './initialProfile'
import type { InitialProfileConfig } from './initialProfile'
import { trialSurvivalConfig } from './survival'
import type { SurvivalConfig } from './survival'

export interface LifeConfig {
  readonly parameterVersion: string
  readonly eventVersion: string
  readonly initial: InitialProfileConfig
  readonly growth: GrowthConfig
  readonly environment: EnvironmentConfig
  readonly condition: Omit<BearConditionConfig, 'parameters'>
  readonly lottery: LotteryConfig
  readonly survival: SurvivalConfig
  readonly facilities: readonly Facility[]
}

// 暫定値の調整時は parameterVersion、イベント定義・有効一覧の変更時は eventVersion も更新する。
export const trialLifeConfig: LifeConfig = {
  parameterVersion: 'life-trial-v3',
  eventVersion: 'life-events-v3',
  initial: trialInitialConfig,
  growth: trialGrowthConfig,
  environment: trialEnvironmentConfig,
  condition: trialBearConditionConfig,
  lottery: trialLottery,
  survival: trialSurvivalConfig,
  facilities: [
    { id: 'A-care', kind: '保護先', regionId: trialInitialConfig.birthplace.region.id },
    {
      id: 'A-zoo',
      kind: '園',
      name: 'こもれびの丘動物園',
      regionId: trialInitialConfig.birthplace.region.id,
    },
  ],
}
