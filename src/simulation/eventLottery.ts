import type { EventParameters } from '../data/eventParameters'
import type { EventId, RouteKey } from '../types/common'
import type { EventDefinition, EventRoute } from '../types/event'
import type { SeasonRecord } from '../types/record'
import { isConditionDepleted } from './bearCondition'
import { createEventContext, evaluateAny } from './eventConditions'
import type { EventContext, EventInput } from './eventConditions'
import { repeatExclusion } from './eventHistory'
import { eventNumber, readParameter } from './eventValues'
import { pickWeighted } from './random'
import type { Random } from './random'

export interface LotteryConfig {
  readonly events: readonly EventDefinition[]
  readonly enabledIds: readonly EventId[]
  readonly parameters: EventParameters
}

type OptionalRoute = Extract<EventRoute, { mode: '任意' }>
type Selection = { readonly eventId: EventId; readonly routeKey: RouteKey }
type Candidate = { readonly baseWeight: number; readonly weight: number } & (
  ({ readonly kind: 'イベント' } & Selection) | { readonly kind: '静かな季節' }
)

interface Exclusion {
  readonly eventId: EventId
  readonly routeKey?: RouteKey
  readonly reason: string
  readonly missing?: readonly string[]
}

interface Diagnostics {
  readonly candidates: readonly Candidate[]
  readonly excluded: readonly Exclusion[]
}

type Slot = SeasonRecord['optionalSlot']
export type LotteryResult = Diagnostics & { readonly optionalSlot: Slot } & (
    | { readonly optionalSlot: '対象外' | '候補なし'; readonly reason: string }
    | { readonly optionalSlot: '静かな季節' }
    | ({ readonly optionalSlot: 'イベント選択' } & Selection)
  )

function slotExclusion(context: EventContext, events: readonly EventDefinition[]) {
  const { input, time, zooSeasons, past, t } = context
  const { state, activity } = input
  if (input.status === '終了') return '人生終了'
  if (time.isBirth) return '誕生した冬'
  if (isConditionDepleted(state)) return '栄養または健康の枯渇'
  if (state.location.kind === '保護') return '保護中'
  if (zooSeasons === 0) return '入園初季'
  if (state.location.kind === '野生') {
    if (time.season === '冬' || activity === '冬眠') return '野生の冬・冬眠中'
    if (activity !== '活動') return '野生での活動を確認できない'
  }
  // 静かな季節や候補なしには発生記録がないため、呼び出し元も使用済みを伝える。
  if (
    input.optionalSlotUsed ||
    past?.some(
      (item) =>
        item.t === t &&
        (item.phase === '任意枠' ||
          events
            .find((e) => e.id === item.eventId)
            ?.routes.some((route) => route.key === item.routeKey && route.mode === '任意')),
    )
  )
    return '任意枠使用済み'
}

function validateDefinitions({ events, enabledIds }: LotteryConfig) {
  const ids = new Set<EventId>()
  for (const event of events) {
    eventNumber(event.id)
    if (ids.has(event.id)) throw new Error(`イベントID重複: ${event.id}`)
    ids.add(event.id)
    if (
      event.scope !== '共通' &&
      (!Array.isArray(event.scope) ||
        !event.scope.length ||
        event.scope.some((region) => !/^R-\S+$/.test(region)))
    )
      throw new Error(`地域が不正です: ${event.id}`)
    if (event.window !== undefined) {
      const { startT, endT } = event.window
      if (
        !Number.isSafeInteger(startT) ||
        !Number.isSafeInteger(endT) ||
        startT < 0 ||
        startT >= endT
      ) {
        throw new RangeError(`適用期間が不正です: ${event.id}`)
      }
    }
    if (
      event.status === 'MVP候補' &&
      (!event.routes.length ||
        !event.resolution ||
        !['生涯一度', '再発可', '年度ごと', '契機ごと', '復帰後'].includes(event.repeat))
    ) {
      throw new Error(`経路・再発制限・結果の定義が不正です: ${event.id}`)
    }
    const keys = new Set<RouteKey>()
    for (const route of event.routes) {
      if (!route.key.trim() || keys.has(route.key))
        throw new Error(`経路キーの不正・重複: ${event.id}`)
      keys.add(route.key)
      if (!['任意', '必須', '後続', '終了'].includes(route.mode))
        throw new Error(`発生方式が不正です: ${event.id}`)
      if (
        route.mode === '任意' &&
        (route.trigger !== '任意枠' ||
          !/^P2[123]\./.test(route.weight) ||
          route.weight.slice(4) !== event.id)
      )
        throw new Error(`任意経路の定義が不正です: ${event.id}`)
    }
  }
  if (new Set(enabledIds).size !== enabledIds.length || enabledIds.some((id) => !ids.has(id))) {
    throw new Error('有効化するイベントIDが重複または未登録です')
  }
}

function scopeExclusion(event: EventDefinition, context: EventContext) {
  if (event.scope !== '共通') {
    if (!context.regionId) return '現在地の地域不明'
    if (!event.scope.includes(context.regionId)) return '対象地域外'
    if (!event.window) return '地域限定の適用期間不明'
  }
  if (event.window && (context.t < event.window.startT || context.t >= event.window.endT))
    return '適用期間外'
}

function evaluateRoute(route: OptionalRoute, context: EventContext) {
  const { parameters } = context
  const baseWeight = readParameter(parameters, route.weight, '重み', '相対値')
  const when = route.when === undefined ? undefined : evaluateAny(route.when, context)
  const unless = route.unless === undefined ? undefined : evaluateAny(route.unless, context)
  // 条件外でも参照ミスや空の条件は検出する。補正は定義順に各1回だけ。
  if (
    route.modifiers !== undefined &&
    (!Array.isArray(route.modifiers) || !route.modifiers.length)
  ) {
    throw new Error('補正条件には空でない配列が必要です')
  }
  let weight = baseWeight
  const missing: string[] = []
  for (const modifier of route.modifiers ?? []) {
    const factor = readParameter(parameters, modifier.factor, '倍率', '倍')
    const check = evaluateAny(modifier.when, context)
    if (check.result === '不明') missing.push(...check.missing)
    if (check.result === '成立') weight *= factor
    if (!Number.isFinite(weight)) throw new RangeError(`補正後の重みが不正です: ${route.weight}`)
  }
  if (when?.result === '不成立') return { reason: '許可条件不成立' }
  if (unless?.result === '成立') return { reason: '除外条件成立' }
  if (when?.result === '不明') return { reason: '許可条件不明', missing: when.missing }
  if (unless?.result === '不明') return { reason: '除外条件不明', missing: unless.missing }
  return { baseWeight, weight, missing }
}

export function collectCandidates(
  input: EventInput,
  config: LotteryConfig,
): Diagnostics & { readonly reason?: string } {
  const context = createEventContext(input, config.parameters)
  const reason = slotExclusion(context, config.events)
  if (reason) return { reason, candidates: [], excluded: [] }
  validateDefinitions(config)
  const { events, enabledIds, parameters } = config
  const cooldown = readParameter(parameters, 'P20.excludeSeasons', '数量', '季節')
  const quiet = readParameter(parameters, 'P20.quietWeight', '重み', '相対値')
  const candidates: Candidate[] = []
  const excluded: Exclusion[] = []
  for (const event of [...events].sort((a, b) => eventNumber(a.id) - eventNumber(b.id))) {
    const eventId = event.id
    if (event.status !== 'MVP候補' || !enabledIds.includes(eventId)) {
      excluded.push({ eventId, reason: '有効化対象外' })
      continue
    }
    // 任意枠で使う専用処理を限定する。
    if (
      event.resolution.kind === '専用' &&
      !(
        (eventId === 'E14' && event.resolution.handler === 'mate') ||
        (eventId === 'E23' && event.resolution.handler === 'capture') ||
        (eventId === 'E26' && event.resolution.handler === 'admit')
      )
    ) {
      excluded.push({ eventId, reason: '専用処理未実装' })
      continue
    }
    const routes = event.routes.filter((route): route is OptionalRoute => route.mode === '任意')
    if (!routes.length) {
      excluded.push({ eventId, reason: '任意経路なし' })
      continue
    }
    const blocked =
      scopeExclusion(event, context) ?? repeatExclusion(event, events, context, cooldown)
    let matched = false
    for (const route of routes) {
      const info = { eventId, routeKey: route.key }
      const check = evaluateRoute(route, context)
      if (blocked) {
        excluded.push({ ...info, reason: blocked })
        continue
      }
      if (check.reason !== undefined) {
        excluded.push({ ...info, reason: check.reason, missing: check.missing })
        continue
      }
      if (matched) throw new Error(`複数の任意経路が同時に成立: ${eventId}`)
      matched = true
      if (check.missing.length) {
        excluded.push({ ...info, reason: '補正条件不明', missing: check.missing })
      } else if (check.weight === 0) {
        excluded.push({ ...info, reason: '重み0' })
      } else {
        candidates.push({
          kind: 'イベント',
          ...info,
          baseWeight: check.baseWeight,
          weight: check.weight,
        })
      }
    }
  }
  if (candidates.length && quiet > 0)
    candidates.push({ kind: '静かな季節', baseWeight: quiet, weight: quiet })
  return { candidates, excluded }
}

// 人生用乱数は最後の抽選にだけ渡す。状態・記録の更新や結果の追加抽選は行わない。
export function drawOptionalEvent(
  life: Random,
  input: EventInput,
  config: LotteryConfig,
): LotteryResult {
  const diagnostics = collectCandidates(input, config)
  if (diagnostics.reason)
    return { ...diagnostics, optionalSlot: '対象外', reason: diagnostics.reason }
  const selected = pickWeighted(life, diagnostics.candidates)
  if (!selected)
    return { ...diagnostics, optionalSlot: '候補なし', reason: '選択可能な実イベントなし' }
  if (selected.kind === '静かな季節') return { ...diagnostics, optionalSlot: '静かな季節' }
  return {
    ...diagnostics,
    optionalSlot: 'イベント選択',
    eventId: selected.eventId,
    routeKey: selected.routeKey,
  }
}
