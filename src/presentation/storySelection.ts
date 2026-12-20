import { trialLifeConfig } from '../data/lifeSimulation'
import { createEventContext, evaluateCondition } from '../simulation/eventConditions'
import { resolveRange } from '../simulation/eventValues'
import { pick, type Random } from '../simulation/random'
import { getSeason } from '../simulation/time'
import type { EventCondition } from '../types/event'
import type { EventOccurrence, LifeRecord, StorySelection } from '../types/record'
import type { StoryText, StoryCondition } from '../types/story'

export function selectText(
  record: LifeRecord,
  t: number,
  step: EventOccurrence,
  catalog: readonly StoryText[],
  random: Random,
): StorySelection {
  const recordKey = { t, order: step.order }
  const terminal = record.ending?.recordKey.t === t && record.ending.recordKey.order === step.order
  const before = step.before.location
  // 捕獲中は野生個体の一時的な状態。出身の森と、当時までの履歴で条件を照合する。
  const location =
    before.kind === '捕獲中' ? { kind: '野生' as const, forestId: before.forestId } : before
  const config = trialLifeConfig
  let context: ReturnType<typeof createEventContext> | undefined
  function matches(condition: StoryCondition): boolean | undefined {
    const { result, routeKey, ending, siblings, ...fields } = condition
    if (result && !result.includes(step.result.key)) return false
    if (routeKey && !routeKey.includes(step.routeKey)) return false
    if (ending && !(terminal && record.ending && ending.includes(record.ending.kind))) return false
    if (siblings) {
      const { gte, lt } = resolveRange(config.lottery.parameters, siblings, '回')
      const n = record.profile.litterSize - 1
      if ((gte !== undefined && n < gte) || (lt !== undefined && n >= lt)) return false
    }
    if (!Object.keys(fields).length) return true
    context ??= createEventContext(
      {
        status: '進行中',
        profile: record.profile,
        state: { ...step.before, location, t },
        order: step.order,
        growth: config.growth,
        history: record.seasons,
        optionalSlotUsed: false,
        activity: before.kind === '野生' ? (getSeason(t) === '冬' ? '冬眠' : '活動') : '対象外',
        forest:
          location.kind === '野生'
            ? record.forests.find((f) => f.id === location.forestId)
            : undefined,
        facility:
          location.kind !== '野生'
            ? config.facilities.find((f) => f.id === location.facilityId)
            : undefined,
        annual: step.before.annual,
        attractants: step.before.attractants,
      },
      config.lottery.parameters,
    )
    const verdict = evaluateCondition(fields as EventCondition, context).result
    return verdict === '不明' ? undefined : verdict === '成立'
  }
  const eligible = catalog
    .filter(
      (row) =>
        row.eventId === step.eventId &&
        (!terminal || row.speaker === '語り手') &&
        (row.speaker !== '母' || step.before.mother === '同行中') &&
        (!row.when || row.when.some(matches)) &&
        !row.unless?.some((condition) => matches(condition) !== false),
    )
    .sort((a, b) => a.order - b.order)
  const pairs = eligible
    .filter((d) => d.kind === '描写')
    .flatMap((d) =>
      eligible
        .filter((l) => l.kind === 'セリフ')
        .filter((l) => l.pair === d.pair)
        .map((l) => ({ descriptionId: d.id, lineId: l.id })),
    )
  const pair = pick(random, pairs)
  return pair ? { recordKey, fallback: false, ...pair } : { recordKey, fallback: true }
}
