import type { InitialProfileConfig } from '../data/initialProfile'
import type { Birthplace } from '../data/regions'
import type { BearState, Profile } from '../types/bear'
import type { Forest } from '../types/environment'
import type { WeightedOption } from '../types/parameter'
import type { RunSpec } from '../types/run'
import {
  RANDOM_VERSION,
  chance,
  createRandomStreams,
  pickWeighted,
  summarizeWeights,
  validateProbability,
} from './random'
import type { Random } from './random'

export const INITIAL_RULES_VERSION = 'birth-v1'

export interface InitialProfile {
  readonly profile: Profile
  readonly state: BearState
  readonly forest: Forest
}

function resolveForest(place: Birthplace, specified: Profile['birthForestId'] | undefined) {
  if (!place?.version || !Array.isArray(place.forests) || !place.region) {
    throw new Error('出生地域と森の設定が必要です')
  }
  const { region, forests, defaultForestId } = place
  if (region.kind !== '架空' || !/^R-\S+$/.test(region.id) || !region.name?.trim()) {
    throw new Error('出生地域には架空地域のIDと名称が必要です')
  }
  const ids = new Set<string>()
  for (const forest of forests) {
    if (!/^F-\S+$/.test(forest.id) || ids.has(forest.id) || forest.regionId !== region.id) {
      throw new Error('出生する森のIDが不正・重複しているか、地域が一致しません')
    }
    ids.add(forest.id)
  }
  if (!ids.has(defaultForestId)) throw new Error('既定の出生先が未登録です')
  const id = specified === undefined ? defaultForestId : specified
  const selected = forests.find((forest) => forest.id === id)
  if (!selected) throw new Error('指定された出生先が未登録です')
  return selected
}

function validateOptions(name: string, items: readonly WeightedOption[], specified?: string) {
  if (!Array.isArray(items) || summarizeWeights(items).positiveCount === 0) {
    throw new Error(`${name}の抽選には正の重みの候補が必要です`)
  }
  if (new Set(items.map((item) => item.key)).size !== items.length) {
    throw new Error(`${name}の候補が重複しています`)
  }
  if (specified !== undefined && !items.some((item) => item.key === specified && item.weight > 0)) {
    throw new RangeError(`指定された${name}は選択できません`)
  }
}

function validatePoints(value: number, config: InitialProfileConfig) {
  if (!Number.isSafeInteger(value) || value < config.minPoints || value > config.maxPoints) {
    throw new RangeError('栄養と健康は設定範囲内の整数で指定してください')
  }
}

function validateForestCondition(probability: number, specified?: boolean) {
  validateProbability(probability)
  if (specified === undefined) return
  if (
    typeof specified !== 'boolean' ||
    (probability === 0 && specified) ||
    (probability === 1 && !specified)
  ) {
    throw new RangeError('森の指定条件が不正か、確率で固定された結果と矛盾しています')
  }
}

// 指定で抽選を省く項目も含め、最初の乱数を消費する前に検査する。
function validateInputs(
  config: InitialProfileConfig,
  overrides: NonNullable<RunSpec['overrides']>,
) {
  if (!config?.parameterVersion || config.birthT !== 0) {
    throw new Error('パラメーターの版と出生時点 t=0 の設定が必要です')
  }
  const { sexWeights, litterWeights, minPoints, maxPoints } = config
  validateOptions('性別', sexWeights, overrides.sex)
  if (sexWeights.some(({ key }) => key !== 'オス' && key !== 'メス')) {
    throw new RangeError('性別の候補が不正です')
  }
  const size = overrides.litterSize
  if (size !== undefined && !Number.isSafeInteger(size)) {
    throw new RangeError('同腹数は整数で指定してください')
  }
  validateOptions('同腹数', litterWeights, size === undefined ? undefined : String(size))
  for (const { key } of litterWeights) {
    const count = Number(key)
    if (!Number.isSafeInteger(count) || count < 1 || String(count) !== key) {
      throw new RangeError('同腹数の候補には正の整数の10進表記が必要です')
    }
  }
  if (
    !Number.isSafeInteger(minPoints) ||
    !Number.isSafeInteger(maxPoints) ||
    minPoints > maxPoints
  ) {
    throw new RangeError('状態値の範囲が不正です')
  }
  validatePoints(config.nutrition, config)
  validatePoints(config.health, config)
  if (overrides.nutrition !== undefined) validatePoints(overrides.nutrition, config)
  if (overrides.health !== undefined) validatePoints(overrides.health, config)
  validateForestCondition(config.nearVillageChance, overrides.nearVillage)
  validateForestCondition(config.trappingAreaChance, overrides.trappingArea)
}

function pickRequired<T extends WeightedOption>(life: Random, items: readonly T[]): T {
  const item = pickWeighted(life, items)
  if (!item) throw new Error('出生に必要な候補がありません')
  return item
}

export function createInitialProfile(
  life: Random,
  config: InitialProfileConfig,
  overrides: RunSpec['overrides'] = {},
): InitialProfile {
  validateInputs(config, overrides)
  const origin = resolveForest(config.birthplace, overrides.birthForestId)

  // P04 → P05 → P10。指定があれば右辺を評価せず、false や 0 も保持する。
  const sex = overrides.sex ?? pickRequired(life, config.sexWeights).key
  const litterSize = overrides.litterSize ?? Number(pickRequired(life, config.litterWeights).key)
  const nearVillage = overrides.nearVillage ?? chance(life, config.nearVillageChance)
  const trappingArea = overrides.trappingArea ?? chance(life, config.trappingAreaChance)

  const forest: Forest = {
    id: origin.id,
    kind: '森',
    regionId: origin.regionId,
    nearVillage,
    trappingArea,
  }
  const profile: Profile = { sex, birthForestId: forest.id, litterSize }
  // 誕生の冬は前年度の環境を作らず、冬の減算も行わない。
  const state: BearState = {
    t: config.birthT,
    nutrition: overrides.nutrition ?? config.nutrition,
    health: overrides.health ?? config.health,
    location: { kind: '野生', forestId: forest.id },
    mother: '同行中',
    settlement: '未判定',
    reproduction: { kind: '平常' },
  }
  return { profile, state, forest }
}

/** 開始時だけ生成器を作る。次の処理も返された random.life を使う。 */
export function startLife(run: RunSpec, config: InitialProfileConfig) {
  if (!run?.versions || typeof run.seed !== 'string' || !config?.birthplace) {
    throw new Error('開始にはシード文字列、版、出生地域の設定が必要です')
  }
  const { versions } = run
  if (
    versions.random !== RANDOM_VERSION ||
    versions.rules !== INITIAL_RULES_VERSION ||
    versions.parameters !== config.parameterVersion ||
    versions.regions !== config.birthplace.version
  ) {
    throw new Error('開始条件と初期生成に使用する版が一致しません')
  }
  const random = createRandomStreams(run.seed)
  const initial = createInitialProfile(random.life, config, run.overrides)
  return { run, ...initial, random }
}
