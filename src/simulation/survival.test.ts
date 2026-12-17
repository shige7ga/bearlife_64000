import { describe, expect, it, vi } from 'vitest'
import { trialSurvivalConfig as config } from '../data/survival'
import type { BearState } from '../types/bear'
import type { Sex } from '../types/common'
import { autumn, occurred } from './eventTestData'
import type { ReproductionInput } from './reproduction'
import { deathProbability, isSafetyLimit, resolveSurvival } from './survival'

function season(t: number, changes: Partial<BearState> = {}, sex: Sex = 'メス'): ReproductionInput {
  return {
    ...autumn,
    profile: { ...autumn.profile, sex },
    state: { ...autumn.state, t, ...changes },
    history: [],
  }
}

function withInjury(input: ReproductionInput, result: string, t = input.state.t, order = 1) {
  return { ...input, history: [{ t, steps: [occurred('E32', order, result, '任意枠')] }] }
}

const noDraw = () => {
  throw new Error('不要な乱数を消費しました')
}

describe('P32 各季で一つだけ選ぶ基礎死亡リスク', () => {
  it.each([
    [0, 0.04],
    [1, 0.04],
    [2, 0.02],
    [5, 0.02],
    [6, 0.015],
    [15, 0.015],
    [16, 0.01],
    [59, 0.01],
    [60, 0.05],
    [99, 0.05],
    [100, 0.1],
    [159, 0.1],
  ])('メスの t=%i では確率 %f', (t, expected) => {
    expect(deathProbability(season(t), config)).toBe(expected)
  })

  it('オスは満3歳で成熟し、成長設定を変えれば独立・成熟・高齢の境界も変わる', () => {
    const male = (t: number) => season(t, {}, 'オス')
    expect(deathProbability(male(11), config)).toBe(0.015)
    expect(deathProbability(male(12), config)).toBe(0.01)
    const growth = {
      ...autumn.growth,
      independenceT: 7,
      maturityAge: { オス: 4, メス: 5 },
      seniorAge: 14,
    }
    expect(deathProbability({ ...male(6), growth }, config)).toBe(0.02)
    expect(deathProbability({ ...male(12), growth }, config)).toBe(0.015)
    expect(deathProbability({ ...male(56), growth }, config)).toBe(0.05)
  })
})

describe('P33 状態による加算と施設の倍率', () => {
  it.each([
    [30, 30, 0.01],
    [29, 30, 0.04],
    [30, 29, 0.06],
    [29, 29, 0.09],
  ])('栄養%i点、健康%i点の野生成獣', (nutrition, health, expected) => {
    expect(deathProbability(season(20, { nutrition, health }), config)).toBe(expected)
  })

  it('母を失った野生の個体だけ独立前に加算し、他の補正とも合算する', () => {
    const mother = '死亡確認による喪失'
    expect(deathProbability(season(5, { mother }), config)).toBe(0.06)
    expect(deathProbability(season(5, { mother, nutrition: 20, health: 20 }), config)).toBe(0.14)
    expect(deathProbability(season(6, { mother }), config)).toBe(0.015)
    expect(deathProbability(season(5, { mother: '同行中' }), config)).toBe(0.02)
    const location = {
      kind: '保護',
      facilityId: 'A-care',
      enteredAt: 5,
      returnForestId: 'F-a',
    } as const
    expect(deathProbability(season(5, { mother, location }), config)).toBe(0.01)
  })

  it('野生で9%の成獣は保護された季節と園で4.5%になる', () => {
    const points = { nutrition: 20, health: 20 }
    const care = season(20, {
      ...points,
      location: { kind: '保護', facilityId: 'A-care', enteredAt: 20, returnForestId: 'F-a' },
    })
    const zoo = season(20, {
      ...points,
      location: { kind: '園', facilityId: 'A-zoo', enteredAt: 15 },
    })
    expect(deathProbability(season(20, points), config)).toBe(0.09)
    expect(deathProbability(care, config)).toBe(0.045)
    expect(deathProbability(zoo, config)).toBe(0.045)
  })

  it('調整後も確率を0〜1に収め、確率0・1では抽選しない', () => {
    const input = season(20, { nutrition: 29 })
    expect(resolveSurvival(noDraw, input, { ...config, nutritionPoints: -2 })).toBeUndefined()
    expect(resolveSurvival(noDraw, input, { ...config, nutritionPoints: 100 })).toBe('自然死')
  })
})

describe('P34 確定死亡と安全上限', () => {
  it('人為死、健康枯渇、栄養枯渇の順で一つに決め、通常抽選をしない', () => {
    const both = season(20, { nutrition: 0, health: 0 })
    const accident = withInjury(both, 'accident')
    expect(resolveSurvival(noDraw, accident, config, true)).toBe('人為死')
    expect(resolveSurvival(noDraw, both, config)).toBe('傷病')
    expect(resolveSurvival(noDraw, accident, config)).toBe('事故')
    expect(resolveSurvival(noDraw, season(20, { health: 0 }), config)).toBe('傷病')
    const depleted = withInjury(season(20, { nutrition: 0 }), 'accident')
    expect(resolveSurvival(noDraw, depleted, config)).toBe('栄養枯渇')
  })

  it('上限到達と終了後は死因を付けず、判定を繰り返さない', () => {
    expect(isSafetyLimit(159, config)).toBe(false)
    expect(isSafetyLimit(160, config)).toBe(true)
    expect(isSafetyLimit(161, config)).toBe(true)
    expect(isSafetyLimit(8, { ...config, safetyLimitT: 8 })).toBe(true)
    expect(resolveSurvival(noDraw, season(160), config)).toBeUndefined()
    expect(resolveSurvival(noDraw, { ...season(0), status: '終了' }, config)).toBeUndefined()
  })

  it.each([0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    '無効な安全上限 %s を拒否する',
    (safetyLimitT) => {
      expect(() => isSafetyLimit(0, { ...config, safetyLimitT })).toThrow(RangeError)
    },
  )
})

describe('通常抽選と死因の優先順位', () => {
  it('今季の補正後確率未満なら死亡、同値なら生存し、いずれも1回だけ抽選する', () => {
    const input = season(20, { nutrition: 20, health: 20 })
    const life = vi.fn().mockReturnValueOnce(0.089).mockReturnValueOnce(0.09)
    expect(resolveSurvival(life, input, config)).toBe('傷病')
    expect(life).toHaveBeenCalledTimes(1)
    expect(resolveSurvival(life, input, config)).toBeUndefined()
    expect(life).toHaveBeenCalledTimes(2)
  })

  it('今季のE32、低健康、低栄養または高齢、死因不詳の順に分類する', () => {
    const dies = (input: ReproductionInput) => resolveSurvival(() => 0, input, config)
    const frail = season(60, { nutrition: 29, health: 29 })
    expect(dies(withInjury(frail, 'accident'))).toBe('事故')
    expect(dies(withInjury(season(60), 'illness'))).toBe('傷病')
    expect(dies(frail)).toBe('傷病')
    expect(dies(season(20, { nutrition: 29 }))).toBe('自然死')
    expect(dies(season(60))).toBe('自然死')
    expect(dies(season(20, { nutrition: 30, health: 30 }))).toBe('死因不詳')
  })

  it('前季や判定順以降の事故を今季の死因にしない', () => {
    const input = season(20)
    const previous = withInjury(input, 'accident', 19)
    const later = withInjury(input, 'accident', 20, input.order)
    expect(resolveSurvival(() => 0, previous, config)).toBe('死因不詳')
    expect(resolveSurvival(() => 0, later, config)).toBe('死因不詳')
    const depleted = withInjury(season(20, { health: 0 }), 'accident', 19)
    expect(resolveSurvival(noDraw, depleted, config)).toBe('傷病')
  })
})
