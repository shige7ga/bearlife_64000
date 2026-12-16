import type { GrowthConfig } from '../data/growth'
import type { BearState, Profile } from '../types/bear'
import type { AnnualEnvironment, Facility, Forest, ForestAttractants } from '../types/environment'
import { getTimeInfo } from './time'

export interface SeasonInput {
  readonly profile: Profile
  readonly state: BearState
  readonly growth: GrowthConfig
  readonly forest?: Forest
  readonly facility?: Facility
  readonly annual?: AnnualEnvironment
  readonly attractants?: ForestAttractants
}

// 季節更新とイベント条件で同じ現在地・環境年度を使う。出生した森には置き換えない。
export function getSeasonContext(input: SeasonInput) {
  const { state, profile, growth, annual, attractants } = input
  const { t, location } = state
  const time = getTimeInfo(t, profile.sex, growth)
  const forest =
    location.kind === '野生' && location.forestId === input.forest?.id ? input.forest : undefined
  const facility =
    location.kind !== '野生' &&
    location.facilityId === input.facility?.id &&
    input.facility.kind === (location.kind === '園' ? '園' : '保護先')
      ? input.facility
      : undefined
  const regionId = forest?.regionId ?? facility?.regionId
  if (
    location.kind !== '野生' &&
    (!Number.isSafeInteger(location.enteredAt) || location.enteredAt < 0 || location.enteredAt > t)
  ) {
    throw new RangeError(location.kind === '園' ? '入園時点が不正です' : '保護開始時点が不正です')
  }
  return {
    time,
    regionId,
    forest,
    zooSeasons: location.kind === '園' ? t - location.enteredAt : undefined,
    annual:
      annual &&
      regionId !== undefined &&
      annual.regionId === regionId &&
      annual.springT === time.springT
        ? annual
        : undefined,
    hasAttractant:
      attractants && attractants.forestId === forest?.id && attractants.springT === time.springT
        ? attractants.hasAttractant
        : undefined,
  }
}
