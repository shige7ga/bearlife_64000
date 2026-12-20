import type { BearConditionConfig } from '../data/bearCondition'
import type { Facility } from '../types/environment'
import type { EventParameters } from '../data/eventParameters'
import type { EventEffect, EventResolution, Outcome } from '../types/event'
import { applyConditionEffects, isConditionDepleted } from './bearCondition'
import type { LotteryConfig, LotteryResult } from './eventLottery'
import { readChoiceWeights } from './eventValues'
import { pickWeighted } from './random'
import type { Random } from './random'
import { resolveEncounter } from './reproduction'
import type { ReproductionInput } from './reproduction'
import { getSeasonContext } from './seasonContext'
import { recordEvent, type SeasonProgress } from './seasonHistory'
import { admitToCare, findCareFacility, resolveCapture } from './wildlifeCare'

function chooseOutcome(
  life: Random,
  resolution: Extract<EventResolution, { kind: '選択' }>,
  parameters: EventParameters,
): Outcome {
  const { options, weights } = resolution
  const keys = options.map((option) => option.key)
  const settings = readChoiceWeights(parameters, weights, keys)
  const selected = pickWeighted(
    life,
    options.map((option, index) => ({ option, weight: settings[index].weight })),
  )
  if (!selected) throw new Error(`正の重みを持つ結果がありません: ${weights}`)
  return selected.option
}

function applyEffects(
  input: ReproductionInput,
  effects: readonly EventEffect[],
  condition: BearConditionConfig,
): ReproductionInput {
  let { state, attractants } = input
  for (const effect of effects) {
    // 点数が尽きたら、母子関係や誘引物を含めて以降の効果を適用しない。
    if (isConditionDepleted(state)) break
    switch (effect.op) {
      case 'addNutrition':
      case 'addHealth':
        state = applyConditionEffects(state, [effect], condition)
        break
      case 'setMother':
        state = { ...state, mother: effect.value }
        break
      case 'setAttractant':
        if (!attractants || getSeasonContext(input).hasAttractant === undefined)
          throw new Error('現在の森・環境年度に対応する誘引物の情報が必要です')
        attractants = { ...attractants, hasAttractant: effect.value }
        break
    }
  }
  return { ...input, state, attractants }
}

/** 任意枠の抽選はやり直さず、選ばれたイベントの結果だけを決めて記録する。 */
export function resolveOptionalEvent(
  life: Random,
  input: ReproductionInput,
  selection: LotteryResult,
  lottery: LotteryConfig,
  condition: BearConditionConfig,
  facilities: readonly Facility[] = [],
): SeasonProgress {
  if (
    input.status === '終了' ||
    isConditionDepleted(input.state) ||
    input.optionalSlotUsed ||
    selection.optionalSlot === '対象外'
  )
    return input
  if (selection.optionalSlot !== 'イベント選択') return { ...input, optionalSlotUsed: true }

  const { eventId, routeKey } = selection
  const event = lottery.events.find((item) => item.id === eventId)
  if (
    event?.status !== 'MVP候補' ||
    !lottery.enabledIds.includes(eventId) ||
    !event.routes.some((route) => route.mode === '任意' && route.key === routeKey)
  )
    throw new Error(`有効な任意経路がありません: ${eventId}.${routeKey}`)

  const { resolution } = event
  if (resolution.kind === '専用') {
    // E14の専用処理は交尾の成否判定と記録の両方を行う。
    if (eventId === 'E14' && resolution.handler === 'mate')
      return resolveEncounter(life, input, selection, lottery)
    if (eventId === 'E23' && resolution.handler === 'capture')
      return resolveCapture(life, input, eventId, facilities, lottery.parameters)
    if (eventId === 'E26' && resolution.handler === 'admit') {
      const facility = findCareFacility(input, facilities, lottery.parameters)
      if (facility) return admitToCare(input, facility)
      throw new Error('受入条件を満たす保護先がありません')
    }
    throw new Error(`任意枠の専用処理が未実装です: ${eventId}`)
  }

  const outcome =
    resolution.kind === '固定' ? resolution : chooseOutcome(life, resolution, lottery.parameters)
  const next = applyEffects(input, outcome.effects, condition)

  const resolved = recordEvent(input, next, '任意枠', {
    eventId,
    routeKey,
    result: { key: outcome.key },
  })
  return eventId === 'E20' || eventId === 'E25'
    ? resolveCapture(life, resolved, eventId, facilities, lottery.parameters)
    : resolved
}
