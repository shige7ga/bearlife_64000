import type { BearConditionConfig } from '../data/bearCondition'
import type { LifeConfig } from '../data/lifeSimulation'
import type { BearState, Location } from '../types/bear'
import type { Forest } from '../types/environment'
import type { LifeEnding, LifeRecord, SeasonRecord } from '../types/record'
import { isConditionDepleted, updateSeasonCondition } from './bearCondition'
import { drawOptionalEvent } from './eventLottery'
import type { LotteryConfig, LotteryResult } from './eventLottery'
import { resolveOptionalEvent } from './eventResolution'
import { applyMilestones, recordBirth } from './milestones'
import type { Random } from './random'
import { resolveBirth, resolveImplantation, updateFamily } from './reproduction'
import { recordEvent, recordInternal, seasonSnapshot } from './seasonHistory'
import type { SeasonProgress } from './seasonHistory'
import { isSafetyLimit, resolveSurvival } from './survival'
import { advanceSeason, getSeason } from './time'
import { findCareFacility, reserveCareExit } from './wildlifeCare'

/** 生成中だけ使う。画面に渡す記録には乱数生成器を入れない。 */
export interface LifeSimulation {
  readonly record: LifeRecord
  readonly state: BearState
  readonly life: Random
  readonly config: LifeConfig
}

function surroundings(location: Location, forests: readonly Forest[], config: LifeConfig) {
  const forestId =
    location.kind === '野生'
      ? location.forestId
      : location.kind === '保護'
        ? location.returnForestId
        : undefined
  const forest = forests.find((item) => item.id === forestId)
  const facility =
    location.kind === '野生'
      ? undefined
      : config.facilities.find((item) => item.id === location.facilityId)
  return { forest, facility }
}

function applyMove(input: SeasonProgress, forests: readonly Forest[], config: LifeConfig) {
  const { moveNext, ...state } = input.state
  if (!moveNext) return input
  if (state.location.kind !== '保護') throw new Error('移動予約は保護中にのみ実行できます')
  const location = moveNext.kind === '園' ? { ...moveNext, enteredAt: state.t } : moveNext
  const place = surroundings(location, forests, config)
  if (location.kind === '野生' ? !place.forest : place.facility?.kind !== '園') {
    throw new Error('移動予約の行き先が未登録です')
  }
  const environment = location.kind === '園' ? { annual: undefined, attractants: undefined } : {}
  return recordInternal(
    input,
    { ...input, ...place, ...environment, state: { ...state, location } },
    '開始',
    '移動',
  )
}

function updateBody(
  life: Random,
  input: SeasonProgress,
  lottery: LotteryConfig,
  condition: BearConditionConfig,
) {
  // E10の直後にE18を記録するため、点数だけを先に計算。反映は家族の経過を処理した後。
  const {
    trigger,
    state: { nutrition, health },
  } = updateSeasonCondition(input, condition)
  let current = input
  if (trigger === '越冬前の蓄え不足') {
    current = recordEvent(input, input, '後続', {
      eventId: 'E18',
      routeKey: 'lowReserve',
      result: { key: 'lowReserve' },
      parentOrder: input.order - 1,
    })
  }
  const family =
    current.state.location.kind === '園' ? current : updateFamily(life, current, lottery)
  const next = { ...family, state: { ...family.state, nutrition, health } }
  return recordInternal(family, next, '季節更新', '季節更新')
}

function progressSeason(
  simulation: LifeSimulation,
  input: SeasonProgress,
  observeDraw?: (selection: LotteryResult) => void,
) {
  const { life, config, record } = simulation
  const { lottery } = config
  const condition = { ...config.condition, parameters: lottery.parameters }
  const moved = applyMove(input, record.forests, config)
  const season = getSeason(moved.state.t)
  const active: SeasonProgress = {
    ...moved,
    activity: moved.state.location.kind !== '野生' ? '対象外' : season === '冬' ? '冬眠' : '活動',
  }
  const location = moved.state.location
  const milestones =
    location.kind === '園'
      ? active
      : applyMilestones(life, active, config, input.state.location.kind === '野生')
  let current = updateBody(life, milestones, lottery, condition)
  if (isConditionDepleted(current.state)) return { current, optionalSlot: '対象外' as const }

  if (location.kind === '園' && location.enteredAt === moved.state.t) {
    current = recordEvent(current, current, '節目', {
      eventId: 'E27',
      routeKey: 'arrival',
      result: { key: 'care' },
    })
    return { current, optionalSlot: '対象外' as const }
  }
  if (location.kind === '野生' && season === '冬') current = resolveBirth(life, current, lottery)
  const eligibleForCare = !!findCareFacility(current, config.facilities, lottery.parameters)
  // 野生に戻った個体は次の保護の候補になれる。
  const eventInput = {
    ...current,
    eligibleForCare,
    repeatEligibility: { E26: current.state.location.kind === '野生' },
  }
  const selection = drawOptionalEvent(life, eventInput, lottery)
  observeDraw?.(selection)
  current = resolveOptionalEvent(life, eventInput, selection, lottery, condition, config.facilities)
  if (
    season === '秋' &&
    current.state.location.kind === '野生' &&
    !current.capture &&
    !isConditionDepleted(current.state)
  ) {
    current = resolveImplantation(life, current, lottery)
  }
  return { current, optionalSlot: selection.optionalSlot }
}

function recordEnding(input: SeasonProgress, ending: LifeEnding) {
  const state = { ...input.state }
  delete state.moveNext
  const details: Record<string, string> = {}
  if (ending.kind === '死亡') {
    details.cause = ending.cause
    if (input.capture) details.reason = input.capture.location.reason
    if (state.reproduction.kind === '育児') details.cubs = 'その後は不明'
  }
  return recordEvent(input, { ...input, state, capture: undefined, status: '終了' }, '終了', {
    eventId: ending.cause === '人為死' ? 'E30' : 'E19',
    routeKey: 'end',
    parentOrder: input.capture?.order,
    result: { key: ending.kind === '死亡' ? 'death' : 'limit', details },
  })
}

/** 1季節だけ進める。humanDeath は将来の処遇処理で既に死亡が確定した場合だけ使う。 */
export function advanceLifeSeason(
  simulation: LifeSimulation,
  humanDeath = false,
  observeDraw?: (selection: LotteryResult) => void,
): LifeSimulation {
  const { record, state, config, life } = simulation
  if (record.status === '終了') return simulation

  const { t } = state
  const atLimit = isSafetyLimit(t, config.survival)
  const previous = record.seasons.at(-1)?.finish
  let current: SeasonProgress = {
    profile: record.profile,
    growth: config.growth,
    state,
    status: record.status,
    ...surroundings(state.location, record.forests, config),
    annual: previous?.annual,
    attractants: previous?.attractants,
    history: record.seasons,
    order: 0,
    optionalSlotUsed: false,
  }
  const start = seasonSnapshot(current)
  let optionalSlot: SeasonRecord['optionalSlot'] = '対象外'
  let ending: LifeEnding | undefined

  if (atLimit) {
    ending = { kind: '安全上限', recordKey: { t, order: current.order } }
  } else {
    if (t === 0) current = recordBirth(current)
    else if (!humanDeath && !isConditionDepleted(state)) {
      const result = progressSeason(simulation, current, observeDraw)
      current = result.current
      optionalSlot = result.optionalSlot
    }
    const cause = current.capture
      ? '人為死'
      : resolveSurvival(life, current, config.survival, humanDeath)
    if (!current.capture) current = recordInternal(current, current, '生存判定', '生存判定')
    if (!cause)
      current = reserveCareExit(life, current, config.lottery.parameters, config.facilities)
    if (cause) ending = { kind: '死亡', cause, recordKey: { t, order: current.order } }
  }

  if (ending) current = recordEnding(current, ending)
  const last = current.history.at(-1)
  if (last?.t !== t) throw new Error('今季の記録がありません')
  const season: SeasonRecord = {
    t,
    start,
    steps: last.steps,
    finish: seasonSnapshot(current),
    optionalSlot,
    survival: atLimit ? '上限で判定なし' : ending ? '死亡' : '生存',
  }
  const forest = current.forest
  const forests =
    forest && !record.forests.some((item) => item.id === forest.id)
      ? [...record.forests, forest]
      : record.forests
  const history = { ...record, forests, seasons: [...record.seasons, season] }
  return {
    ...simulation,
    state: ending ? current.state : advanceSeason(current.state),
    record: ending ? { ...history, status: '終了', ending } : history,
  }
}
