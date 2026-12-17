import type { EventId } from '../types/common'
import type { EventDefinition } from '../types/event'
import type { SeasonRecord } from '../types/record'
import { getEnvironmentSpringT } from './time'

export type History = readonly Pick<SeasonRecord, 't' | 'steps'>[]

// 終了時の状態や生存結果がまだ決まっていない今季にも、順番に記録を足せる。
export function appendStep(
  history: History,
  t: number,
  step: SeasonRecord['steps'][number],
): History {
  const last = history.at(-1)
  if (last && last.t > t) throw new Error('過去の季節には記録を追加できません')
  if (!Number.isSafeInteger(step.order) || step.order < 0) throw new RangeError('記録順が不正です')
  if (last?.t !== t) return [...history, { t, steps: [step] }]
  if (last.steps.some((item) => item.order >= step.order)) {
    throw new Error('今季の最後の記録より後の順番が必要です')
  }
  return [...history.slice(0, -1), { ...last, steps: [...last.steps, step] }]
}

// 今季は判定位置より前の記録だけを見る。season.finish や今季の最終結果は参照しない。
export function pastEvents(history: History | undefined, t: number, order: number) {
  if (!Number.isSafeInteger(order) || order < 0) throw new RangeError('判定順が不正です')
  if (history === undefined) return undefined
  const events = history.flatMap((season) => {
    if (season.t > t) return []
    return season.steps.flatMap((step) => {
      if (season.t === t && step.order >= order) return []
      if (step.kind !== 'イベント') return []
      return [
        {
          t: season.t,
          order: step.order,
          eventId: step.eventId,
          result: step.result.key,
          routeKey: step.routeKey,
          phase: step.before.phase,
        },
      ]
    })
  })
  return events.sort((a, b) => a.t - b.t || a.order - b.order)
}

export type PastEvents = ReturnType<typeof pastEvents>

// E20より後のE24を経て、放獣の翌季節以降。錯誤捕獲からの放獣だけでは該当しない。
export function isReturnVisit(events: PastEvents, t: number) {
  if (!events) return undefined
  let visited = false
  for (const event of events) {
    if (event.eventId === 'E20') visited = true
    if (visited && event.eventId === 'E24' && event.t < t) return true
  }
  return false
}

export interface RepeatContext {
  readonly t: number
  readonly past: PastEvents
  /** 新しい契機があるか、前回から復帰したかを判定できる処理から受け取る。 */
  readonly repeatEligibility?: Readonly<Partial<Record<EventId, boolean>>>
}

export function repeatExclusion(
  event: EventDefinition,
  definitions: readonly EventDefinition[],
  context: RepeatContext,
  excludeSeasons: number,
): string | undefined {
  const { past, t, repeatEligibility } = context
  if (!past) return '履歴不明'
  if (
    event.exclusiveGroup &&
    definitions.some(
      (other) =>
        other.id !== event.id &&
        other.exclusiveGroup === event.exclusiveGroup &&
        past.some((item) => item.eventId === other.id),
    )
  )
    return '排他グループの別イベントが発生済み'

  const last = past.filter((item) => item.eventId === event.id).at(-1)
  if (last?.t === t) return '今季に発生済み'
  if (last && t - last.t <= excludeSeasons) return '直近の重複制限'
  if (event.repeat === '生涯一度' && last) return '生涯一度のイベントが発生済み'
  if (event.repeat === '年度ごと') {
    const spring = getEnvironmentSpringT(t)
    if (spring === undefined) return '環境年度不明'
    if (last && last.t >= spring) return '同じ環境年度に発生済み'
  }
  if (event.repeat === '契機ごと' || (event.repeat === '復帰後' && last)) {
    const eligible = repeatEligibility?.[event.id]
    if (eligible === undefined) return '契機・復帰の情報が不明'
    if (!eligible) return '新しい契機・復帰なし'
  }
  return undefined
}
