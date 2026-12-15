import { describe, expect, it, vi } from 'vitest'
import { trialGrowthConfig as config } from '../data/growth'
import type { GrowthConfig } from '../data/growth'
import { trialInitialConfig } from '../data/initialProfile'
import type { BearState } from '../types/bear'
import { createInitialProfile } from './initialProfile'
import { createRandomStreams } from './random'
import {
  advanceSeason,
  getAge,
  getEnvironmentSpringT,
  getGrowthStage,
  getSeason,
  getTimeInfo,
  matchesAgeRange,
  matchesTimeFields,
} from './time'

const { state: birth } = createInitialProfile(createRandomStreams('42').life, trialInitialConfig)

describe('年齢・季節・環境年度', () => {
  it.each([
    [0, 0, '冬', undefined],
    [1, 0, '春', 1],
    [2, 0, '夏', 1],
    [3, 0, '秋', 1],
    [4, 1, '冬', 1],
    [5, 1, '春', 5],
    [6, 1, '夏', 5],
    [7, 1, '秋', 5],
    [8, 2, '冬', 5],
    [9, 2, '春', 9],
    [59, 14, '秋', 57],
    [60, 15, '冬', 57],
    [61, 15, '春', 61],
  ] as const)('t=%i は満%i歳の%s、年度の春は %s', (t, age, season, springT) => {
    expect(getAge(t)).toBe(age)
    expect(getSeason(t)).toBe(season)
    expect(getEnvironmentSpringT(t)).toBe(springT)
  })

  it('初期状態から同じ入力で同じ春に進み、乱数を消費しない', () => {
    const life = vi.fn(createRandomStreams('42').life)
    const { profile, state } = createInitialProfile(life, trialInitialConfig)
    life.mockClear()
    const random = vi.spyOn(Math, 'random')
    try {
      const spring = advanceSeason(state)
      expect(state.t).toBe(0)
      expect(spring).not.toBe(state)
      expect(spring).toStrictEqual({ ...state, t: 1 })
      expect(advanceSeason(state)).toStrictEqual(spring)
      expect(getTimeInfo(spring.t, profile.sex, config)).toMatchObject({
        age: 0,
        season: '春',
        springT: 1,
        stage: '母に依存する時期',
      })
      expect(life).not.toHaveBeenCalled()
      expect(random).not.toHaveBeenCalled()
    } finally {
      random.mockRestore()
    }
  })

  it('秋から冬に進めても元の状態を変えず、移動予約や育児などを処理しない', () => {
    const state: BearState = {
      ...birth,
      t: 23,
      mother: '通常の子別れ済み',
      settlement: '近くに定着',
      reproduction: { kind: '育児', bornAt: 20, bornCount: 2, livingCount: 1 },
      location: { kind: '保護', facilityId: 'A-care', enteredAt: 22, returnForestId: 'F-origin' },
      moveNext: { kind: '野生', forestId: 'F-origin' },
    }
    const before = structuredClone(state)
    const next = advanceSeason(state)
    expect(state).toStrictEqual(before)
    expect(next).toStrictEqual({ ...before, t: 24 })
    expect(getAge(next.t)).toBe(getAge(state.t) + 1)
    expect(getEnvironmentSpringT(next.t)).toBe(getEnvironmentSpringT(state.t))
  })
})

describe('試作用設定での成長段階', () => {
  it.each([
    [0, '新生児期', '新生児期'],
    [1, '母に依存する時期', '母に依存する時期'],
    [2, '母に依存する時期', '母に依存する時期'],
    [5, '母に依存する時期', '母に依存する時期'],
    [6, '独り立ち', '独り立ち'],
    [7, '若齢期', '若齢期'],
    [11, '若齢期', '若齢期'],
    [12, '成獣期', '若齢期'],
    [13, '成獣期', '若齢期'],
    [15, '成獣期', '若齢期'],
    [16, '成獣期', '成獣期'],
    [17, '成獣期', '成獣期'],
    [59, '成獣期', '成獣期'],
    [60, '高齢期', '高齢期'],
    [61, '高齢期', '高齢期'],
  ] as const)('t=%i でオスは%s、メスは%s', (t, male, female) => {
    expect(getGrowthStage(t, 'オス', config)).toBe(male)
    expect(getGrowthStage(t, 'メス', config)).toBe(female)
    const time = getTimeInfo(t, 'メス', config)
    expect(time.isBirth).toBe(t === 0)
    expect(time.isNursingPeriod).toBe(t <= 1)
    expect(time.isIndependence).toBe(t === 6)
    expect(time.isMature).toBe(t >= 16)
    expect(time.isSenior).toBe(t >= 60)
  })

  it('母を失い保護されても年齢上の段階は進み、節目に母との関係は書き換わらない', () => {
    const orphan: BearState = {
      ...birth,
      mother: '死亡確認による喪失',
      location: { kind: '保護', facilityId: 'A-care', enteredAt: 0, returnForestId: 'F-origin' },
    }
    const spring = advanceSeason(orphan)
    expect(getTimeInfo(spring.t, 'オス', config)).toMatchObject({
      stage: '母に依存する時期',
      isNursingPeriod: true,
    })
    const milestone = advanceSeason({ ...orphan, t: 5 })
    expect(getGrowthStage(milestone.t, 'オス', config)).toBe('独り立ち')
    expect(milestone).toStrictEqual({ ...orphan, t: 6 })
    expect(advanceSeason({ ...birth, t: 5 }).mother).toBe('同行中')
  })

  it('別の設定を渡すと授乳期間・独立・成熟・高齢の境界が変わる', () => {
    const other: GrowthConfig = {
      nursingEndT: 2,
      independenceT: 5,
      maturityAge: { オス: 2, メス: 3 },
      seniorAge: 14,
    }
    expect(getTimeInfo(2, 'メス', other).isNursingPeriod).toBe(true)
    expect(getGrowthStage(5, 'メス', other)).toBe('独り立ち')
    expect(getGrowthStage(6, 'メス', other)).toBe('若齢期')
    expect(getGrowthStage(8, 'オス', other)).toBe('成獣期')
    expect(getGrowthStage(12, 'メス', other)).toBe('成獣期')
    expect(getGrowthStage(56, 'オス', other)).toBe('高齢期')
  })
})

describe('時間に関する条件だけを照合する', () => {
  it('年齢の下限を含み、上限を含まない。片側だけでも指定できる', () => {
    expect(matchesAgeRange(0, { gte: 1 })).toBe(false)
    expect(matchesAgeRange(1, { gte: 1, lt: 2 })).toBe(true)
    expect(matchesAgeRange(2, { gte: 1, lt: 2 })).toBe(false)
    expect(matchesAgeRange(1, { lt: 2 })).toBe(true)
  })

  it('季節・段階は各候補のいずれかに一致し、指定した全項目を満たす必要がある', () => {
    const time = getTimeInfo(6, 'オス', config)
    expect(
      matchesTimeFields(time, {
        age: { gte: 1, lt: 2 },
        season: ['春', '夏'],
        stage: ['独り立ち', '若齢期'],
      }),
    ).toBe(true)
    expect(matchesTimeFields(time, { season: ['夏'], age: { lt: 1 } })).toBe(false)
    expect(matchesTimeFields(time, { season: ['冬'] })).toBe(false)
    expect(matchesTimeFields(time, { stage: ['若齢期'] })).toBe(false)
    expect(matchesTimeFields(time, {})).toBe(true)
  })
})

describe('不正な入力と数値の限界', () => {
  const max = Number.MAX_SAFE_INTEGER
  it.each([-1, 0.5, NaN, Infinity, -Infinity, max + 1])('不正な t=%s を丸めない', (t) => {
    expect(() => getAge(t)).toThrow(RangeError)
    expect(() => getSeason(t)).toThrow(RangeError)
    expect(() => getEnvironmentSpringT(t)).toThrow(RangeError)
    expect(() => getGrowthStage(t, 'メス', config)).toThrow(RangeError)
    expect(() => advanceSeason({ ...birth, t })).toThrow(RangeError)
  })

  it('安全な最大値までは進めて、その次は拒否する', () => {
    const last = advanceSeason({ ...birth, t: max - 1 })
    expect(last.t).toBe(max)
    expect(getSeason(last.t)).toBe('秋')
    expect(getEnvironmentSpringT(last.t)).toBe(max - 2)
    expect(() => advanceSeason(last)).toThrow(RangeError)
  })

  const invalid: Partial<GrowthConfig>[] = [
    { nursingEndT: -1 },
    { nursingEndT: 6 },
    { independenceT: 1, nursingEndT: 0 },
    { independenceT: 5.5 },
    { independenceT: 11 },
    { independenceT: 12 },
    { maturityAge: { オス: NaN, メス: 4 } },
    { maturityAge: { オス: 3, メス: Infinity } },
    { seniorAge: 4 },
    { seniorAge: 3 },
    { seniorAge: max },
  ]
  it.each(invalid)('成長設定の不正・順序の矛盾を拒否する %j', (changes) => {
    expect(() => getGrowthStage(0, 'オス', { ...config, ...changes })).toThrow(RangeError)
  })

  it('不正な年齢や矛盾する区間、未解決の参照は受け付けない', () => {
    expect(() => matchesAgeRange(-1, { lt: 2 })).toThrow(RangeError)
    expect(() => matchesAgeRange(1, { gte: NaN })).toThrow(RangeError)
    expect(() => matchesAgeRange(1, { lt: Infinity })).toThrow(RangeError)
    expect(() => matchesAgeRange(1, { gte: 2, lt: 2 })).toThrow(RangeError)
    expect(() => matchesAgeRange(1, { lt: 'P08.seniorAge' })).toThrow(TypeError)
  })
})
