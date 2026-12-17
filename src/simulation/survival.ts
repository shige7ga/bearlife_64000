import type { SurvivalConfig } from '../data/survival'
import type { DeathCause } from '../types/record'
import { isConditionDepleted } from './bearCondition'
import { pastEvents } from './eventHistory'
import { chance } from './random'
import type { Random } from './random'
import type { ReproductionInput } from './reproduction'
import type { SeasonInput } from './seasonContext'
import { getTimeInfo } from './time'

/** 季節開始時、予約移動を含むすべての生活処理より先に確認する。 */
export function isSafetyLimit(t: number, config: SurvivalConfig): boolean {
  if (!Number.isSafeInteger(t) || t < 0) {
    throw new RangeError('経過季節数は0以上の安全な整数で指定してください')
  }
  if (!Number.isSafeInteger(config.safetyLimitT) || config.safetyLimitT <= 0) {
    throw new RangeError('安全上限は正の安全な整数で指定してください')
  }
  return t >= config.safetyLimitT
}

function assessRisk(input: SeasonInput, config: SurvivalConfig) {
  const { state, profile, growth } = input
  const { t, nutrition, health, location, mother } = state
  const { age, isMature, isSenior } = getTimeInfo(t, profile.sex, growth)
  const dependent = t < growth.independenceT
  const { basePercent, lowBelow } = config

  // P32 最初の春までは授乳や母との同行の有無にかかわらず同じ区分。
  let percent: number
  if (t <= 1) percent = basePercent.early
  else if (dependent) percent = basePercent.dependent
  else if (!isMature) percent = basePercent.young
  else if (!isSenior) percent = basePercent.adult
  else if (age < config.oldestAge) percent = basePercent.senior
  else percent = basePercent.oldest

  // P33 補正と死因分類で同じ境界を使う。
  const lowNutrition = nutrition < lowBelow
  const lowHealth = health < lowBelow
  if (lowNutrition) percent += config.nutritionPoints
  if (lowHealth) percent += config.healthPoints
  if (location.kind === '野生' && dependent && mother === '死亡確認による喪失') {
    percent += config.orphanPoints
  }
  if (location.kind !== '野生') percent *= config.facilityMultiplier
  if (!Number.isFinite(percent)) throw new RangeError('死亡リスクは有限の数値で指定してください')

  const probability = Math.min(1, Math.max(0, percent / 100))
  return { probability, lowNutrition, lowHealth, isSenior }
}

/** 通常抽選に使う1季節の死亡確率（0〜1）。乱数を消費しない。 */
export function deathProbability(input: SeasonInput, config: SurvivalConfig): number {
  return assessRisk(input, config).probability
}

function currentInjury(input: ReproductionInput) {
  const { t } = input.state
  const event = pastEvents(input.history, t, input.order)?.find(
    (item) => item.t === t && item.eventId === 'E32',
  )
  if (!event) return undefined
  if (event.result === 'accident') return '事故'
  if (event.result === 'illness') return '傷病'
  throw new Error('E32の結果が不明です')
}

/** 今季の最終状態から死因を一つだけ返す。生存・判定対象外なら undefined。 */
export function resolveSurvival(
  life: Random,
  input: ReproductionInput,
  config: SurvivalConfig,
  humanDeath = false,
): DeathCause | undefined {
  const { state } = input
  if (input.status === '終了' || isSafetyLimit(state.t, config)) return undefined
  if (humanDeath) return '人為死'
  if (isConditionDepleted(state)) {
    if (state.health <= 0) return currentInjury(input) ?? '傷病'
    return '栄養枯渇'
  }

  const risk = assessRisk(input, config)
  if (!chance(life, risk.probability)) return undefined

  // 死亡が決まったときだけ今季の記録を参照し、原因別の抽選はしない。
  const injury = currentInjury(input)
  if (injury) return injury
  if (risk.lowHealth) return '傷病'
  if (risk.lowNutrition || risk.isSenior) return '自然死'
  return '死因不詳'
}
