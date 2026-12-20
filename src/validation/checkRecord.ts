import type { LifeConfig } from '../data/lifeSimulation'
import type { FinishedLife } from '../presentation/presentation'
import { isReturnVisit, pastEvents } from '../simulation/eventHistory'
import { readParameter } from '../simulation/eventValues'
import { getTimeInfo } from '../simulation/time'
import type { EventId, ParameterRef } from '../types/common'
import type { EventOccurrence, SeasonRecord } from '../types/record'

export interface RecordIssue {
  code: string
  t: number
  order?: number
  eventId?: EventId
}

const endingIds: readonly EventId[] = ['E19', 'E30']
const zooIds: readonly EventId[] = ['E19', 'E27', 'E28', 'E32']

function validReproduction(
  event: EventOccurrence,
  t: number,
  sex: FinishedLife['profile']['sex'],
  config: LifeConfig,
) {
  const { before, after, result } = event
  const time = getTimeInfo(t, sex, config.growth)
  if (!time.isMature || before.location.kind !== '野生') return false
  const parameters = config.lottery.parameters
  const threshold = (ref: ParameterRef) => readParameter(parameters, ref, '閾値', '点')
  switch (event.eventId) {
    case 'E14': {
      const min = threshold('P24.minCondition')
      const expected = result.key === 'mated' && sex === 'メス' ? '着床待ち' : '平常'
      return (
        time.season === '夏' &&
        before.mother !== '同行中' &&
        before.reproduction.kind === '平常' &&
        before.nutrition >= min &&
        before.health >= min &&
        ['mated', 'encounter'].includes(result.key) &&
        after.reproduction.kind === expected &&
        (after.reproduction.kind !== '着床待ち' || after.reproduction.matedAt === t)
      )
    }
    case 'E15':
      return (
        sex === 'メス' &&
        time.season === '秋' &&
        before.reproduction.kind === '着床待ち' &&
        before.reproduction.matedAt === t - 1 &&
        before.nutrition >= threshold('P25.minNutrition') &&
        before.health >= threshold('P25.minHealth') &&
        result.key === 'implanted' &&
        after.reproduction.kind === '妊娠' &&
        after.reproduction.implantedAt === t
      )
    case 'E16': {
      const min = threshold('P26.minCondition')
      return (
        sex === 'メス' &&
        time.season === '冬' &&
        before.reproduction.kind === '妊娠' &&
        before.reproduction.implantedAt === t - 1 &&
        before.nutrition >= min &&
        before.health >= min &&
        result.key === 'born' &&
        after.reproduction.kind === '育児' &&
        after.reproduction.bornAt === t &&
        result.details?.bornCount === after.reproduction.bornCount &&
        after.reproduction.livingCount === after.reproduction.bornCount
      )
    }
    default:
      return true
  }
}

function validZooEntry(previous: SeasonRecord | undefined, season: SeasonRecord) {
  const move = season.steps[0]
  const { location } = season.finish
  return (
    location.kind === '園' &&
    location.enteredAt === season.t &&
    previous?.finish.location.kind === '保護' &&
    previous.survival === '生存' &&
    previous.finish.moveNext?.kind === '園' &&
    previous.finish.moveNext.facilityId === location.facilityId &&
    move?.kind === '内部処理' &&
    move.action === '移動' &&
    move.before.location.kind === '保護' &&
    move.after.location.kind === '園'
  )
}

const expectedSeason: Partial<Record<EventId, ReturnType<typeof getTimeInfo>['season']>> = {
  E01: '冬',
  E02: '冬',
  E04: '春',
  E05: '春',
  E06: '夏',
  E07: '夏',
  E08: '秋',
  E09: '秋',
  E10: '冬',
  E11: '夏',
  E12: '春',
  E13: '春',
  E18: '冬',
}

export function checkRecord(
  life: FinishedLife,
  config: LifeConfig,
  report: (issue: RecordIssue) => void,
) {
  const once = new Set<EventId>(['E01', 'E02', 'E11', 'E12', 'E13'])
  for (const event of config.lottery.events) if (event.repeat === '生涯一度') once.add(event.id)
  const seen = new Set<EventId>()
  const lastSeen = new Map<EventId, number>()
  const { minPoints, maxPoints } = config.condition
  const cooldown = readParameter(config.lottery.parameters, 'P20.excludeSeasons', '数量', '季節')
  const end = life.ending.recordKey
  let endingCount = 0
  for (const [index, season] of life.seasons.entries()) {
    const { t, steps, start, finish } = season
    if (t !== index) {
      report({ code: 'season-order', t })
      continue
    }
    const { season: time } = getTimeInfo(t, life.profile.sex, config.growth)
    function flag(code: string, step?: SeasonRecord['steps'][number]) {
      report({
        code,
        t,
        order: step?.order,
        eventId: step?.kind === 'イベント' ? step.eventId : undefined,
      })
    }
    function checkPoints(
      state: Pick<typeof start, 'nutrition' | 'health'>,
      step?: SeasonRecord['steps'][number],
    ) {
      if (
        ![state.nutrition, state.health].every(
          (value) => Number.isInteger(value) && value >= minPoints && value <= maxPoints,
        )
      )
        flag('points-range', step)
    }
    checkPoints(start)
    checkPoints(finish)
    const previous = life.seasons[index - 1]
    if (
      previous &&
      (start.nutrition !== previous.finish.nutrition ||
        start.health !== previous.finish.health ||
        start.mother !== previous.finish.mother ||
        start.reproduction.kind !== previous.finish.reproduction.kind ||
        JSON.stringify(start.location) !== JSON.stringify(previous.finish.location))
    )
      flag('season-continuity')
    if (t > end.t) flag('after-end')
    const expectedSurvival =
      t !== end.t ? '生存' : life.ending.kind === '死亡' ? '死亡' : '上限で判定なし'
    if (season.survival !== expectedSurvival || (t === end.t && finish.moveNext))
      flag('season-ending')
    if (
      season.survival === '上限で判定なし' &&
      (t !== config.survival.safetyLimitT || steps.length !== 1)
    )
      flag('safety-limit')
    if (finish.location.kind === '園' && start.location.kind !== '園') {
      if (!validZooEntry(previous, season)) flag('zoo-entry', steps[0])
      if (
        steps.filter(
          (step) =>
            step.kind === 'イベント' && step.eventId === 'E27' && step.routeKey === 'arrival',
        ).length !== 1 ||
        season.optionalSlot !== '対象外'
      )
        flag('zoo-arrival')
    }
    if (start.location.kind === '園' && finish.location.kind !== '園') flag('zoo-exit')
    let optional = 0
    for (const [order, step] of steps.entries()) {
      checkPoints(step.before, step)
      checkPoints(step.after, step)
      if (step.order !== order) flag('step-order', step)
      if (t === end.t && order > end.order) flag('after-end', step)
      if (step.before.phase === '任意枠') optional++
      if (step.kind !== 'イベント') continue
      const id = step.eventId
      if (
        step.parentOrder !== undefined &&
        (step.parentOrder >= order || steps[step.parentOrder]?.kind !== 'イベント')
      )
        flag('parent-order', step)
      if (once.has(id) && seen.has(id)) flag('once-only', step)
      const last = lastSeen.get(id)
      if (step.before.phase === '任意枠' && last !== undefined && t - last <= cooldown)
        flag('optional-repeat', step)
      lastSeen.set(id, t)
      if ((id === 'E13' && seen.has('E12')) || (id === 'E12' && seen.has('E13')))
        flag('settlement-exclusive', step)
      seen.add(id)
      if (
        (expectedSeason[id] && expectedSeason[id] !== time) ||
        ((id === 'E01' || id === 'E02') && t !== 0) ||
        (id === 'E03' && t > config.growth.nursingEndT) ||
        (id === 'E11' && t !== config.growth.independenceT) ||
        id === 'E21' ||
        id === 'E29'
      )
        flag('calendar-or-scope', step)
      if (
        ['E14', 'E15', 'E16'].includes(id) &&
        !validReproduction(step, t, life.profile.sex, config)
      )
        flag('reproduction', step)
      if (
        (['E03', 'E04', 'E11', 'E17'].includes(id) && step.before.mother !== '同行中') ||
        (id === 'E17' &&
          (t >= config.growth.independenceT || step.after.mother !== '死亡確認による喪失')) ||
        (id === 'E11' && step.after.mother !== '通常の子別れ済み')
      )
        flag('mother-history', step)
      if (id === 'E25' && !isReturnVisit(pastEvents(life.seasons, t, order), t))
        flag('release-history', step)
      if (
        step.before.location.kind === '園' &&
        (!zooIds.includes(id) || (id === 'E32' && step.routeKey !== 'zooInjury'))
      )
        flag('wild-event-at-zoo', step)
      if (endingIds.includes(id)) {
        endingCount++
        const expectedId = life.ending.cause === '人為死' ? 'E30' : 'E19'
        const expectedResult = life.ending.kind === '死亡' ? 'death' : 'limit'
        if (
          t !== end.t ||
          order !== end.order ||
          order !== steps.length - 1 ||
          id !== expectedId ||
          step.result.key !== expectedResult ||
          step.result.details?.cause !== life.ending.cause
        )
          flag('terminal-event', step)
      }
    }
    if (optional > 1 || optional !== Number(season.optionalSlot === 'イベント選択'))
      flag(
        'optional-slot',
        steps.find((step) => step.before.phase === '任意枠'),
      )
  }
  if (!seen.has('E01') || !seen.has('E02')) report({ code: 'birth-record', t: 0 })
  if (endingCount !== 1 || life.seasons.at(-1)?.t !== end.t)
    report({ code: 'ending-count', ...end })
}
