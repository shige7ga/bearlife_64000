import type { EventParameters } from '../data/eventParameters'
import type { GrowthConfig } from '../data/growth'
import type { BearState, Profile } from '../types/bear'
import type { Activity } from '../types/common'
import type { AnnualEnvironment, Facility, Forest, ForestAttractants } from '../types/environment'
import type {
  ConditionResult,
  EventCondition,
  EventConditionFields,
  HistoryCondition,
} from '../types/event'
import type { LifeRecord } from '../types/record'
import { isReturnVisit, pastEvents } from './eventHistory'
import type { History, RepeatContext } from './eventHistory'
import { eventNumber, readParameter, resolveRange } from './eventValues'
import { getTimeInfo, matchesTimeFields } from './time'

export interface EventInput {
  readonly profile: Profile
  readonly state: BearState
  readonly growth: GrowthConfig
  readonly status: LifeRecord['status']
  readonly optionalSlotUsed: boolean
  readonly activity?: Activity
  readonly forest?: Forest
  readonly facility?: Facility
  readonly annual?: AnnualEnvironment
  readonly attractants?: ForestAttractants
  readonly history?: History
  /** 今季の判定位置。この順番以降の履歴はまだ起きていない。 */
  readonly order: number
  readonly eligibleForCare?: boolean
  readonly repeatEligibility?: RepeatContext['repeatEligibility']
}

// 同じ判定中は同じ現在地・年度・履歴を参照する。出生した森への置き換えは行わない。
export function createEventContext(input: EventInput, parameters: EventParameters) {
  const { state, profile, growth, annual, attractants } = input
  const { t, location } = state
  const time = getTimeInfo(t, profile.sex, growth)
  const past = pastEvents(input.history, t, input.order)
  const forest =
    location.kind === '野生' && location.forestId === input.forest?.id ? input.forest : undefined
  const facility =
    location.kind !== '野生' &&
    location.facilityId === input.facility?.id &&
    input.facility.kind === (location.kind === '園' ? '園' : '保護先')
      ? input.facility
      : undefined
  const regionId = forest?.regionId ?? facility?.regionId
  const zooSeasons = location.kind === '園' ? t - location.enteredAt : undefined
  if (
    location.kind === '園' &&
    (!Number.isSafeInteger(location.enteredAt) || location.enteredAt < 0 || location.enteredAt > t)
  ) {
    throw new RangeError('入園時点が不正です')
  }
  return {
    input,
    parameters,
    time,
    t,
    past,
    returnVisit: isReturnVisit(past, t),
    regionId,
    forest,
    zooSeasons,
    repeatEligibility: input.repeatEligibility,
    annual:
      annual && annual.regionId === regionId && annual.springT === time.springT
        ? annual
        : undefined,
    hasAttractant:
      attractants && attractants.forestId === forest?.id && attractants.springT === time.springT
        ? attractants.hasAttractant
        : undefined,
  }
}

export type EventContext = ReturnType<typeof createEventContext>

interface Evaluation {
  readonly result: ConditionResult
  readonly missing: readonly string[]
}

function compare(value: boolean | undefined, field: string): Evaluation {
  if (value === undefined) return { result: '不明', missing: [field] }
  return { result: value ? '成立' : '不成立', missing: [] }
}

// ANDでは不成立、ORでは成立が一つあれば、他の項目が不明でも結論が出る。
function combine(items: readonly Evaluation[], mode: 'AND' | 'OR'): Evaluation {
  const decisive = mode === 'AND' ? '不成立' : '成立'
  if (items.some((item) => item.result === decisive)) return { result: decisive, missing: [] }
  const missing = [...new Set(items.flatMap((item) => item.missing))]
  if (missing.length) return { result: '不明', missing }
  return { result: mode === 'AND' ? '成立' : '不成立', missing: [] }
}

function within(value: number, range: { gte?: number; lt?: number }) {
  return (
    (range.gte === undefined || value >= range.gte) && (range.lt === undefined || value < range.lt)
  )
}

function historyMatches(condition: HistoryCondition, context: EventContext) {
  const { past, t, parameters } = context
  if (
    Object.keys(condition).some((key) => !['eventId', 'result', 'count', 'elapsed'].includes(key))
  ) {
    throw new Error('履歴条件の項目が不正です')
  }
  eventNumber(condition.eventId)
  if (condition.result !== undefined && !condition.result.trim())
    throw new Error('結果キーが空です')
  const count = condition.count && resolveRange(parameters, condition.count, '回')
  const elapsed = condition.elapsed && resolveRange(parameters, condition.elapsed, '季節')
  if (!past) return compare(undefined, 'history')
  const matches = past.filter(
    (item) =>
      item.eventId === condition.eventId &&
      (condition.result === undefined || item.result === condition.result),
  )
  const last = matches.at(-1)
  // 未経験なら回数0を照合できる。経過季節数は存在しない。
  const enough = count ? within(matches.length, count) : last !== undefined
  const recent = !elapsed || (last !== undefined && within(t - last.t, elapsed))
  return compare(enough && recent, 'history')
}

function isDisplayed(seasons: number | undefined, parameters: EventParameters) {
  const threshold = readParameter(parameters, 'P23.displayAfter', '閾値', '季節')
  return seasons !== undefined && seasons >= threshold
}

// 誤記した列挙値を「不成立」として通すと、unless の除外が効かなくなる。
const choices = {
  sex: ['オス', 'メス'],
  season: ['春', '夏', '秋', '冬'],
  stage: ['新生児期', '母に依存する時期', '独り立ち', '若齢期', '成獣期', '高齢期'],
  life: ['野生', '保護', '園'],
  activity: ['活動', '冬眠', '対象外'],
  mother: ['同行中', '通常の子別れ済み', '死亡確認による喪失'],
  reproduction: ['平常', '着床待ち', '妊娠', '育児'],
  settlement: ['未判定', '遠くに定着', '近くに定着'],
  food: ['多', '並', '少'],
  mast: ['豊', '並', '凶'],
  winter: ['通常', '厳しい'],
} satisfies EventConditionFields

export function evaluateCondition(condition: EventCondition, context: EventContext): Evaluation {
  const { input, time, parameters, annual, forest, zooSeasons } = context
  const { state, profile } = input
  const lists = {
    sex: profile.sex,
    life: state.location.kind,
    activity: input.activity,
    mother: state.mother,
    reproduction: state.reproduction.kind,
    settlement: state.settlement,
    food: annual?.food,
    mast: annual?.mast,
    winter: annual?.winter,
  }
  const flags = {
    nearVillage: forest?.nearVillage,
    trappingArea: forest?.trappingArea,
    hasAttractant: context.hasAttractant,
    firstZooSeason: zooSeasons === 0,
    eligibleForCare: input.eligibleForCare,
    returnVisit: context.returnVisit,
    single:
      state.t >= input.growth.independenceT &&
      state.mother !== '同行中' &&
      state.reproduction.kind === '平常',
    displayed: condition.displayed === undefined ? undefined : isDisplayed(zooSeasons, parameters),
  }

  const tests: Evaluation[] = []
  const keys = Object.keys(condition)
  if (!keys.length) throw new Error('空の条件です')
  for (const key of keys) {
    const value = condition[key as keyof EventCondition]
    if (value === undefined || (Array.isArray(value) && !value.length))
      throw new Error(`空の条件: ${key}`)
    if (Object.hasOwn(choices, key)) {
      const valid: readonly string[] = choices[key as keyof typeof choices]
      if (!Array.isArray(value) || value.some((v) => !valid.includes(v)))
        throw new Error(`列挙条件が不正です: ${key}`)
      if (key === 'season' || key === 'stage') continue // 時間条件は既存の関数でまとめて照合
      const actual = lists[key as keyof typeof lists]
      tests.push(compare(actual === undefined ? undefined : value.includes(actual), key))
    } else if (Object.hasOwn(flags, key)) {
      const actual = flags[key as keyof typeof flags]
      if (typeof value !== 'boolean') throw new Error(`${key} には真偽値が必要です`)
      tests.push(compare(actual === undefined ? undefined : actual === value, key))
    } else if (!['age', 'nutrition', 'health', 'zooSeasons', 'history'].includes(key)) {
      throw new Error(`未対応の条件: ${key}`)
    }
  }

  const age =
    condition.age === undefined ? undefined : resolveRange(parameters, condition.age, '歳')
  tests.push(
    compare(
      matchesTimeFields(time, { age, season: condition.season, stage: condition.stage }),
      'time',
    ),
  )

  function range(key: 'nutrition' | 'health' | 'zooSeasons', actual: number | undefined) {
    const expected = condition[key]
    if (expected === undefined) return
    const limits = resolveRange(parameters, expected, key === 'zooSeasons' ? '季節' : '点')
    tests.push(compare(actual === undefined ? undefined : within(actual, limits), key))
  }
  range('nutrition', state.nutrition)
  range('health', state.health)
  range('zooSeasons', zooSeasons)
  for (const item of condition.history ?? []) tests.push(historyMatches(item, context))
  return combine(tests, 'AND')
}

export function evaluateAny(
  conditions: readonly EventCondition[],
  context: EventContext,
): Evaluation {
  if (!Array.isArray(conditions) || !conditions.length) throw new Error('空の条件配列です')
  return combine(
    conditions.map((condition) => evaluateCondition(condition, context)),
    'OR',
  )
}
