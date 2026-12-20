import type { EventParameters } from '../data/eventParameters'
import type { NextMove } from '../types/bear'
import type { Facility } from '../types/environment'
import { isConditionDepleted } from './bearCondition'
import { isSingle } from './eventConditions'
import { pastEvents } from './eventHistory'
import { readChoiceWeights, readParameter } from './eventValues'
import { chance, pickWeighted, type Random } from './random'
import { recordEvent, recordInternal, type SeasonProgress } from './seasonHistory'

export function findCareFacility(
  input: SeasonProgress,
  facilities: readonly Facility[],
  parameters: EventParameters,
) {
  const { state, forest, growth } = input
  if (
    state.location.kind !== '野生' ||
    isConditionDepleted(state) ||
    !forest ||
    forest.id !== state.location.forestId
  )
    return undefined
  const orphan = state.t < growth.independenceT && state.mother === '死亡確認による喪失'
  const below = readParameter(parameters, 'P29.healthBelow', '閾値', '点')
  if (!orphan && !(isSingle(input) && state.health < below)) return undefined
  return facilities.find(
    (facility) => facility.kind === '保護先' && facility.regionId === forest.regionId,
  )
}

export function admitToCare(input: SeasonProgress, facility: Facility) {
  const { capture, state } = input
  const { location } = state
  if (location.kind !== '野生') throw new Error('保護前の森が必要です')
  const next: SeasonProgress = {
    ...input,
    facility,
    capture: undefined,
    activity: '対象外',
    state: {
      ...state,
      location: {
        kind: '保護',
        facilityId: facility.id,
        enteredAt: state.t,
        returnForestId: location.forestId,
      },
    },
  }
  return recordEvent(input, next, capture ? '後続' : '任意枠', {
    eventId: 'E26',
    routeKey: capture ? 'afterCapture' : 'direct',
    parentOrder: capture?.order,
    result: { key: 'admitted' },
  })
}

/** 任意の出没・錯誤捕獲から一度だけ呼ぶ。捕獲中の所在地は処理記録にだけ残す。 */
export function resolveCapture(
  life: Random,
  input: SeasonProgress,
  origin: 'E20' | 'E23' | 'E25',
  facilities: readonly Facility[],
  parameters: EventParameters,
) {
  const { state } = input
  if (state.location.kind !== '野生' || !isSingle(input) || isConditionDepleted(state)) return input
  const bycatch = origin === 'E23'
  if (!bycatch && !chance(life, readParameter(parameters, 'P28.captureChance', '確率', '0〜1')))
    return input

  const reason = bycatch ? '錯誤捕獲' : '管理目的'
  const recapture =
    pastEvents(input.history, state.t, input.order)?.some(
      (event) => event.eventId === 'E22' || event.eventId === 'E23',
    ) ?? false
  const captured = recordEvent(
    input,
    {
      ...input,
      capture: {
        order: input.order,
        location: { kind: '捕獲中', reason, forestId: state.location.forestId },
      },
    },
    bycatch ? '任意枠' : '後続',
    {
      eventId: bycatch ? 'E23' : 'E22',
      routeKey: bycatch ? 'bycatch' : 'managed',
      parentOrder: bycatch ? undefined : input.order - 1,
      result: { key: 'captured', details: { reason, recapture } },
    },
  )
  const facility = findCareFacility(captured, facilities, parameters)
  const options = readChoiceWeights(parameters, 'P30.disposition', ['release', 'care', 'death'])
  const outcome = pickWeighted(
    life,
    options.filter((option) => option.key !== 'care' || facility),
  )
  if (outcome?.key === 'release') {
    return recordEvent(captured, { ...captured, capture: undefined }, '後続', {
      eventId: 'E24',
      routeKey: 'release',
      parentOrder: input.order,
      result: { key: 'released' },
    })
  }
  if (outcome?.key === 'care' && facility) return admitToCare(captured, facility)
  // 捕獲状態が残るのは、人為死が確定して終了記録を作る場合だけ。
  if (outcome?.key === 'death') return captured
  throw new Error('有効な処遇の候補がありません')
}

export function reserveCareExit(
  life: Random,
  input: SeasonProgress,
  parameters: EventParameters,
  facilities: readonly Facility[],
) {
  const { state } = input
  const { location, t, health } = state
  if (location.kind !== '保護' || state.moveNext) return input
  if (t - location.enteredAt < readParameter(parameters, 'P31.minSeasons', '数量', '季節'))
    return input
  if (
    t < input.growth.independenceT ||
    health < readParameter(parameters, 'P31.minHealth', '閾値', '点')
  )
    return input
  const zoo = facilities.find(
    (facility) => facility.kind === '園' && facility.regionId === input.forest?.regionId,
  )
  const options = readChoiceWeights(parameters, 'P31.destinations', ['wild', 'zoo'])
  const outcome = pickWeighted(
    life,
    options.filter((option) => option.key === 'wild' || zoo),
  )
  let moveNext: NextMove
  if (outcome?.key === 'wild') moveNext = { kind: '野生', forestId: location.returnForestId }
  else if (outcome?.key === 'zoo' && zoo) moveNext = { kind: '園', facilityId: zoo.id }
  else return input
  const next = {
    ...input,
    state: { ...state, moveNext },
  }
  return recordInternal(input, next, '移動予約', '移動予約')
}
