import type { BearConditionConfig } from '../data/bearCondition'
import type { BearState } from '../types/bear'
import type { Season } from '../types/common'
import type { AnnualEnvironment } from '../types/environment'
import type { EventEffect, FollowUpTrigger } from '../types/event'
import { readParameter } from './eventValues'
import { getSeasonContext } from './seasonContext'
import type { SeasonInput } from './seasonContext'

export interface SeasonConditionResult {
  readonly state: BearState
  /** E10の時点で判定するE18の契機。履歴への記録は進行側で行う。 */
  readonly trigger?: Extract<FollowUpTrigger, '越冬前の蓄え不足'>
}

export function isConditionDepleted(state: BearState): boolean {
  return state.nutrition <= 0 || state.health <= 0
}

function checkPoint(value: number, config: BearConditionConfig) {
  if (!Number.isSafeInteger(value) || value < config.minPoints || value > config.maxPoints) {
    throw new RangeError('状態値と境界は設定範囲内の整数で指定してください')
  }
}

function validateState(state: BearState, config: BearConditionConfig) {
  const { minPoints, maxPoints } = config
  if (
    !Number.isSafeInteger(minPoints) ||
    !Number.isSafeInteger(maxPoints) ||
    minPoints >= maxPoints
  ) {
    throw new RangeError('状態値の上下限が不正です')
  }
  checkPoint(state.nutrition, config)
  checkPoint(state.health, config)
}

// 季節の補正はすべて足した後に一度だけ、イベントの増減は効果ごとに上下限を適用する。
function changePoints(value: number, config: BearConditionConfig, ...changes: number[]) {
  let total = value
  for (const change of changes) {
    if (!Number.isSafeInteger(change) || !Number.isSafeInteger(total + change)) {
      throw new RangeError('点数の増減と合計は安全な整数である必要があります')
    }
    total += change
  }
  return Math.max(config.minPoints, Math.min(config.maxPoints, total))
}

function environmentChange(season: Season, annual: AnnualEnvironment, config: BearConditionConfig) {
  let change: number
  switch (season) {
    case '春':
    case '夏':
      change = config.food[annual.food]
      break
    case '秋':
      change = config.mast[annual.mast]
      break
    case '冬':
      change = config.winter[annual.winter]
      break
  }
  if (change === undefined) throw new RangeError(`${season}の年間環境または補正値が不足しています`)
  return change
}

function healthChange(nutrition: number, config: BearConditionConfig) {
  const { declineBelow, recoverFrom, decline, recovery } = config.health
  checkPoint(declineBelow, config)
  checkPoint(recoverFrom, config)
  if (declineBelow >= recoverFrom) throw new RangeError('健康の悪化・回復の境界が不正です')
  if (nutrition < declineBelow) return decline
  if (nutrition >= recoverFrom) return recovery
  return 0
}

function nutritionBelow(
  state: BearState,
  ref: 'P17.forageBelow' | 'P18.lowReserveBelow',
  config: BearConditionConfig,
) {
  const threshold = readParameter(config.parameters, ref, '閾値', '点')
  checkPoint(threshold, config)
  return state.nutrition < threshold
}

/** 節目の処理後、任意枠の前に1季節1回だけ呼ぶ。時刻や所在地は変更しない。 */
export function updateSeasonCondition(
  input: SeasonInput,
  config: BearConditionConfig,
): SeasonConditionResult {
  const { state } = input
  validateState(state, config)
  const { time, annual } = getSeasonContext(input)
  if (time.isBirth || isConditionDepleted(state)) return { state }

  const { location } = state
  if (location.kind === '保護') {
    // 保護された季節はすでに野生の更新を済ませている。
    if (location.enteredAt === state.t) return { state }
    return {
      state: {
        ...state,
        nutrition: changePoints(state.nutrition, config, config.care.nutrition),
        health: changePoints(state.health, config, config.care.health),
      },
    }
  }
  if (location.kind === '園') {
    const { target, maxStep, health } = config.zoo
    checkPoint(target, config)
    if (!Number.isSafeInteger(maxStep) || maxStep < 0)
      throw new RangeError('園の最大移動幅が不正です')
    const step = Math.max(-maxStep, Math.min(maxStep, target - state.nutrition))
    return {
      state: {
        ...state,
        nutrition: changePoints(state.nutrition, config, step),
        health: changePoints(state.health, config, health),
      },
    }
  }

  if (!annual)
    throw new Error('野生の状態更新には現在の森と地域・環境年度が一致する年間環境が必要です')
  const { season } = time
  const lowReserve = season === '冬' && nutritionBelow(state, 'P18.lowReserveBelow', config)
  checkPoint(config.springBelow, config)
  const springRecovery = season === '春' && state.nutrition < config.springBelow
  const orphan = state.mother === '死亡確認による喪失' && time.stage === '母に依存する時期'
  const nutrition = changePoints(
    state.nutrition,
    config,
    config.base[season],
    environmentChange(season, annual, config),
    springRecovery ? config.springBonus : 0,
    orphan ? config.orphanChange : 0,
  )
  const health = changePoints(state.health, config, healthChange(nutrition, config))
  const next = { ...state, nutrition, health }
  return lowReserve ? { state: next, trigger: '越冬前の蓄え不足' } : { state: next }
}

/** 確定した結果の点数効果だけを順に反映する。結果の抽選やP16の再実行はしない。 */
export function applyConditionEffects(
  state: BearState,
  effects: readonly EventEffect[],
  config: BearConditionConfig,
): BearState {
  validateState(state, config)
  let next = state
  for (const effect of effects) {
    if (isConditionDepleted(next)) break
    if (effect.op !== 'addNutrition' && effect.op !== 'addHealth') continue
    const delta = readParameter(config.parameters, effect.ref, '点数', '点')
    // 通常採食だけは効果直前の栄養を確認する。代替食にこの制約はない。
    if (effect.ref === 'P17.forageGain' && !nutritionBelow(next, 'P17.forageBelow', config))
      continue
    const key = effect.op === 'addNutrition' ? 'nutrition' : 'health'
    next = { ...next, [key]: changePoints(next[key], config, delta) }
  }
  return next
}
