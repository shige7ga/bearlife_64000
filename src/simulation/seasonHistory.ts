import type { CapturedLocation } from '../types/bear'
import type { EventOccurrence, InternalStep, Phase, SeasonSnapshot } from '../types/record'
import type { EventInput } from './eventConditions'
import { appendStep } from './eventHistory'
import type { History } from './eventHistory'
import { getSeasonContext } from './seasonContext'

export interface SeasonProgress extends EventInput {
  readonly history: History
  readonly capture?: { readonly order: number; readonly location: CapturedLocation }
}

export function seasonSnapshot(input: SeasonProgress): SeasonSnapshot {
  const { t, ...state } = input.state
  if (t === 0) return state
  const { annual, hasAttractant, time } = getSeasonContext(input)
  // 保護期間も復帰先の森の情報を残す。野生のイベント条件には使わない。
  if (state.location.kind === '保護' && input.forest?.id === state.location.returnForestId) {
    const forest = input.forest
    return {
      ...state,
      annual:
        input.annual?.regionId === forest.regionId && input.annual.springT === time.springT
          ? input.annual
          : undefined,
      attractants:
        input.attractants?.forestId === forest.id && input.attractants.springT === time.springT
          ? input.attractants
          : undefined,
    }
  }
  return {
    ...state,
    annual,
    attractants: hasAttractant !== undefined ? input.attractants : undefined,
  }
}

type EventEntry = Pick<EventOccurrence, 'eventId' | 'routeKey' | 'result' | 'parentOrder'>
type InternalEntry = Pick<InternalStep, 'kind' | 'action' | 'reproductionResult'>

function recordStep(
  input: SeasonProgress,
  next: SeasonProgress,
  phase: Phase,
  entry: (EventEntry & { kind: 'イベント' }) | InternalEntry,
): SeasonProgress {
  const step = {
    ...entry,
    order: input.order,
    before: {
      ...seasonSnapshot(input),
      ...(input.capture && { location: input.capture.location }),
      phase,
    },
    after: {
      ...seasonSnapshot(next),
      ...(next.capture && { location: next.capture.location }),
      phase,
    },
  }
  return {
    ...next,
    history: appendStep(input.history, input.state.t, step),
    order: input.order + 1,
    optionalSlotUsed: input.optionalSlotUsed || phase === '任意枠',
  }
}

export function recordEvent(
  input: SeasonProgress,
  next: SeasonProgress,
  phase: Phase,
  event: EventEntry,
): SeasonProgress {
  return recordStep(input, next, phase, { ...event, kind: 'イベント' })
}

export function recordInternal(
  input: SeasonProgress,
  next: SeasonProgress,
  phase: Phase,
  action: InternalStep['action'],
  reproductionResult?: InternalStep['reproductionResult'],
): SeasonProgress {
  return recordStep(input, next, phase, { kind: '内部処理', action, reproductionResult })
}
