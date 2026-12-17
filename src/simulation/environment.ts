import type { EnvironmentConfig } from '../data/environment'
import type { InitialProfileConfig } from '../data/initialProfile'
import type { BearState } from '../types/bear'
import type { ForestId } from '../types/common'
import type { AnnualEnvironment, Forest, ForestAttractants } from '../types/environment'
import { chance, pickWeighted, summarizeWeights, validateProbability } from './random'
import type { Random } from './random'
import { getSeasonContext } from './seasonContext'
import type { SeasonInput } from './seasonContext'

/** P07は独立後の該当する春に一度だけ。定着が決まってから年間環境を作る。 */
export function settleForest(
  life: Random,
  input: SeasonInput,
  config: EnvironmentConfig,
  initial: InitialProfileConfig,
): { state: BearState; forest: Forest } | undefined {
  const { time, forest } = getSeasonContext(input)
  const { state, profile, growth } = input
  if (!Number.isSafeInteger(config.settlementAge) || config.settlementAge < 0) {
    throw new RangeError('定着の開始年齢は0以上の整数で指定してください')
  }
  if (
    time.season !== '春' ||
    time.age < config.settlementAge ||
    state.t < growth.independenceT ||
    state.mother === '同行中' ||
    state.location.kind !== '野生' ||
    state.settlement !== '未判定'
  ) {
    return undefined
  }
  if (!forest) throw new Error('定着判定には現在地と一致する森が必要です')

  validateProbability(initial.nearVillageChance)
  validateProbability(initial.trappingAreaChance)
  const settlement = pickWeighted(life, config.settlementWeights[profile.sex])?.key
  if (!settlement) throw new Error('定着先の候補がありません')
  if (settlement === '近くに定着') return { state: { ...state, settlement }, forest }

  // E12だけが新しい森を作る。同じ架空地域に留め、出生先のIDとは区別する。
  let id: ForestId = `${forest.id}-far`
  while (
    id === profile.birthForestId ||
    initial.birthplace.forests.some((place) => place.id === id)
  ) {
    id = `${id}-far`
  }
  return {
    state: { ...state, settlement, location: { kind: '野生', forestId: id } },
    forest: {
      id,
      kind: '森',
      regionId: forest.regionId,
      nearVillage: chance(life, initial.nearVillageChance),
      trappingArea: chance(life, initial.trappingAreaChance),
    },
  }
}

/** 春の抽選後は翌冬まで同じ年度を使い、誘引物の除去も引き継ぐ。 */
export function updateEnvironment(
  life: Random,
  input: SeasonInput,
  config: EnvironmentConfig,
): { annual?: AnnualEnvironment; attractants?: ForestAttractants } {
  const context = getSeasonContext(input)
  const { season, springT } = context.time
  if (springT === undefined) return {}

  const { location } = input.state
  // 保護中は復帰先の森、園では施設の地域だけを対象にする。
  const forest =
    location.kind === '保護' && input.forest?.id === location.returnForestId
      ? input.forest
      : context.forest
  const regionId = forest?.regionId ?? context.regionId
  if (!regionId || (!forest && location.kind !== '園')) {
    throw new Error('環境更新には現在地または復帰先に一致する地域・森が必要です')
  }

  const { annual, attractants } = input
  const started = annual?.springT === springT || attractants?.springT === springT
  if (season !== '春' || started) {
    if (annual?.springT !== springT || annual.regionId !== regionId) {
      throw new Error('地域・環境年度が一致する年間環境が必要です')
    }
    if (!forest) return { annual }
    if (attractants?.springT !== springT || attractants.forestId !== forest.id) {
      throw new Error('森・環境年度が一致する誘引物の記録が必要です')
    }
    return { annual, attractants }
  }

  const { foodWeights, mastWeights, harshWinterChance, attractantChance } = config
  validateProbability(harshWinterChance)
  validateProbability(attractantChance)
  if (
    !summarizeWeights(foodWeights).positiveCount ||
    !summarizeWeights(mastWeights).positiveCount
  ) {
    throw new Error('食料・堅果にはそれぞれ正の重みの候補が必要です')
  }

  // 抽選順も再現条件。里から遠い場合は誘引物に乱数を使わない。
  const food = pickWeighted(life, foodWeights)
  const mast = pickWeighted(life, mastWeights)
  if (!food || !mast) throw new Error('食料・堅果を決定できません')
  const next: AnnualEnvironment = {
    regionId,
    springT,
    food: food.key,
    mast: mast.key,
    winter: chance(life, harshWinterChance) ? '厳しい' : '通常',
  }
  if (!forest) return { annual: next }
  return {
    annual: next,
    attractants: {
      forestId: forest.id,
      springT,
      hasAttractant: forest.nearVillage && chance(life, attractantChance),
    },
  }
}
