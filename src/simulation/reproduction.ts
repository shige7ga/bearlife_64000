import type { Reproduction } from '../types/bear'
import type { EventOccurrence, InternalStep, Phase, StepSnapshot } from '../types/record'
import { isConditionDepleted } from './bearCondition'
import { createEventContext, evaluateAny } from './eventConditions'
import type { EventInput } from './eventConditions'
import { appendStep } from './eventHistory'
import type { History } from './eventHistory'
import { collectCandidates } from './eventLottery'
import type { LotteryConfig, LotteryResult } from './eventLottery'
import { readParameter } from './eventValues'
import { chance, pickWeighted, summarizeWeights } from './random'
import type { Random } from './random'
import { getSeasonContext } from './seasonContext'
import { getAge, getSeason } from './time'

// 判定のたびに返された状態・履歴・次の記録順を一緒に引き継ぐ。
export interface ReproductionInput extends EventInput {
  readonly history: History
}

type Entry =
  | Pick<EventOccurrence, 'kind' | 'eventId' | 'routeKey' | 'result'>
  | {
      kind: '内部処理'
      action: '繁殖判定' | '家族の変化'
      reproductionResult: NonNullable<InternalStep['reproductionResult']>
    }

function record(
  input: ReproductionInput,
  reproduction: Reproduction,
  entry: Entry,
): ReproductionInput {
  const { t, ...snapshot } = input.state
  const { annual, hasAttractant } = getSeasonContext(input)
  const encounter = entry.kind === 'イベント' && entry.eventId === 'E14'
  const family = entry.kind === '内部処理' && entry.action === '家族の変化'
  const phase: Phase = encounter ? '任意枠' : family ? '節目' : '後続'
  const before: StepSnapshot = {
    ...snapshot,
    phase,
    annual,
    attractants: hasAttractant === undefined ? undefined : input.attractants,
  }
  const after = { ...before, reproduction }
  const step = { ...entry, order: input.order, before, after }
  return {
    ...input,
    state: { ...input.state, reproduction },
    history: appendStep(input.history, t, step),
    order: input.order + 1,
    optionalSlotUsed: input.optionalSlotUsed || encounter,
  }
}

function canContinue(input: ReproductionInput) {
  return (
    input.status === '進行中' &&
    input.state.location.kind === '野生' &&
    !isConditionDepleted(input.state)
  )
}

/** 夏の任意枠を引いた後。選ばれた経路を照合し、引き直さずに交尾だけを判定する。 */
export function resolveEncounter(
  life: Random,
  input: ReproductionInput,
  selection: LotteryResult,
  config: LotteryConfig,
): ReproductionInput {
  if (
    !canContinue(input) ||
    selection.optionalSlot !== 'イベント選択' ||
    selection.eventId !== 'E14'
  )
    return input
  const { candidates } = collectCandidates(input, config)
  const eligible = candidates.some(
    (item) =>
      item.kind === 'イベント' &&
      item.eventId === selection.eventId &&
      item.routeKey === selection.routeKey,
  )
  if (!eligible) return input

  const mated = chance(life, readParameter(config.parameters, 'P24.matingChance', '確率', '0〜1'))
  const next: Reproduction =
    mated && input.profile.sex === 'メス'
      ? { kind: '着床待ち', matedAt: input.state.t }
      : input.state.reproduction
  return record(input, next, {
    kind: 'イベント',
    eventId: selection.eventId,
    routeKey: selection.routeKey,
    result: { key: mated ? 'mated' : 'encounter' },
  })
}

// 後続は任意枠の重みや再発制限を使わない。身体条件はE15・E16の定義から読む。
function followUpRoute(input: ReproductionInput, config: LotteryConfig, id: 'E15' | 'E16') {
  const event = config.events.find((item) => item.id === id)
  const handler = id === 'E15' ? 'implant' : 'birth'
  const trigger = id === 'E15' ? 'P25着床成立' : 'P26出産成立'
  const route = event?.routes.find((item) => item.mode === '後続' && item.trigger === trigger)
  if (
    event?.status !== 'MVP候補' ||
    event.resolution.kind !== '専用' ||
    event.resolution.handler !== handler ||
    !route?.when
  ) {
    throw new Error(`${id}の後続経路または専用処理が未設定です`)
  }
  const context = createEventContext(input, config.parameters)
  if (evaluateAny(route.when, context).result !== '成立') return undefined
  if (route.unless && evaluateAny(route.unless, context).result !== '不成立') return undefined
  return route
}

/** 秋の採食・傷病などを反映した後。同じ年度の夏は、今の秋のちょうど1季節前。 */
export function resolveImplantation(
  life: Random,
  input: ReproductionInput,
  config: LotteryConfig,
): ReproductionInput {
  const { t, reproduction } = input.state
  if (
    !canContinue(input) ||
    input.profile.sex !== 'メス' ||
    reproduction.kind !== '着床待ち' ||
    getSeason(t) !== '秋'
  )
    return input

  const route = followUpRoute(input, config, 'E15')
  if (
    reproduction.matedAt !== t - 1 ||
    !route ||
    !chance(life, readParameter(config.parameters, 'P25.implantationChance', '確率', '0〜1'))
  ) {
    return record(
      input,
      { kind: '平常' },
      {
        kind: '内部処理',
        action: '繁殖判定',
        reproductionResult: '着床不成立',
      },
    )
  }
  return record(
    input,
    { kind: '妊娠', implantedAt: t },
    {
      kind: 'イベント',
      eventId: 'E15',
      routeKey: route.key,
      result: { key: 'implanted' },
    },
  )
}

/** 冬の栄養・健康を更新した後。出産が成立した場合だけ一腹の頭数を抽選する。 */
export function resolveBirth(
  life: Random,
  input: ReproductionInput,
  config: LotteryConfig,
): ReproductionInput {
  const { t, reproduction } = input.state
  if (
    !canContinue(input) ||
    input.profile.sex !== 'メス' ||
    reproduction.kind !== '妊娠' ||
    t === 0 ||
    getSeason(t) !== '冬'
  )
    return input

  const route = followUpRoute(input, config, 'E16')
  if (reproduction.implantedAt === t - 1 && route) {
    const { parameters } = config
    const probability = readParameter(parameters, 'P26.birthChance', '確率', '0〜1')
    const litter = [
      { count: 1, weight: readParameter(parameters, 'P05.oneCub', '重み', '相対値') },
      { count: 2, weight: readParameter(parameters, 'P05.twoCubs', '重み', '相対値') },
      { count: 3, weight: readParameter(parameters, 'P05.threeCubs', '重み', '相対値') },
    ]
    if (!summarizeWeights(litter).positiveCount) throw new Error('一腹の頭数に正の重みが必要です')
    if (chance(life, probability)) {
      const selected = pickWeighted(life, litter)
      if (!selected) throw new Error('出生頭数の候補がありません')
      const bornCount = selected.count
      return record(
        input,
        { kind: '育児', bornAt: t, bornCount, livingCount: bornCount },
        {
          kind: 'イベント',
          eventId: 'E16',
          routeKey: route.key,
          result: { key: 'born', details: { bornCount } },
        },
      )
    }
  }
  return record(
    input,
    { kind: '平常' },
    {
      kind: '内部処理',
      action: '繁殖判定',
      reproductionResult: '出産不成立',
    },
  )
}

/** 本人が乳を飲む期間とは別に、育てている子の誕生を起点にP03を適用する。 */
export function getCubStatus(input: ReproductionInput) {
  const { t, reproduction } = input.state
  if (!canContinue(input) || reproduction.kind !== '育児' || input.profile.sex !== 'メス')
    return undefined
  const { bornAt, bornCount, livingCount } = reproduction
  const elapsed = t - bornAt
  if (
    getSeason(bornAt) !== '冬' ||
    elapsed < 0 ||
    elapsed > input.growth.independenceT ||
    !Number.isSafeInteger(bornCount) ||
    !Number.isSafeInteger(livingCount) ||
    livingCount <= 0 ||
    livingCount > bornCount
  ) {
    throw new RangeError('育児中の出生時点または頭数が不正です')
  }
  return {
    elapsed,
    age: getAge(elapsed),
    nursing: elapsed <= input.growth.nursingEndT,
    independent: elapsed === input.growth.independenceT,
  }
}

/** 季節の節目で、栄養・健康の更新より先に呼ぶ。P27は子ごとでなく一腹で1回。 */
export function updateFamily(
  life: Random,
  input: ReproductionInput,
  config: LotteryConfig,
): ReproductionInput {
  const { t, reproduction } = input.state
  if (reproduction.kind !== '育児') return input
  const cubs = getCubStatus(input)
  if (!cubs || cubs.elapsed === 0) return input
  const alreadyChecked = input.history.some(
    (season) =>
      season.t === t &&
      season.steps.some(
        (step) =>
          step.kind === '内部処理' &&
          step.action === '家族の変化' &&
          step.reproductionResult !== undefined,
      ),
  )
  if (alreadyChecked) return input

  if (cubs.independent) {
    if (getSeason(t) !== '夏') throw new RangeError('子別れの時点は夏に設定してください')
    return record(
      input,
      { kind: '平常' },
      {
        kind: '内部処理',
        action: '家族の変化',
        reproductionResult: '子別れ',
      },
    )
  }
  const lost = chance(life, readParameter(config.parameters, 'P27.lossChance', '確率', '0〜1'))
  const livingCount = reproduction.livingCount - (lost ? 1 : 0)
  const next: Reproduction = livingCount === 0 ? { kind: '平常' } : { ...reproduction, livingCount }
  return record(input, next, {
    kind: '内部処理',
    action: '家族の変化',
    reproductionResult: livingCount === 0 ? '全頭喪失' : lost ? '一部喪失' : '喪失なし',
  })
}
