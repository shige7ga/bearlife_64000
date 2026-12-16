import { describe, expect, it } from 'vitest'
import { trialEventParameters } from '../data/eventParameters'
import type { EventParameters } from '../data/eventParameters'
import type { EventCondition } from '../types/event'
import { createEventContext, evaluateAny, evaluateCondition } from './eventConditions'
import type { EventInput } from './eventConditions'
import { autumn, occurred } from './eventTestData'

const parameters: EventParameters = {
  useTrial: true,
  entries: {
    ...trialEventParameters.entries,
    'P08.age': { kind: '閾値', unit: '歳', status: '確定', value: 2 },
    'P16.limit': { kind: '閾値', unit: '点', status: '確定', value: 50 },
    'P16.delta': { kind: '点数', unit: '点', status: '確定', value: 50 },
    'P28.chance': { kind: '確率', unit: '0〜1', status: '確定', value: 0.5 },
    'P20.wait': { kind: '閾値', unit: '季節', status: '確定', value: 2 },
    'P20.count': { kind: '閾値', unit: '回', status: '確定', value: 2 },
  },
}

function check(condition: EventCondition, changes: Partial<EventInput> = {}) {
  return evaluateCondition(condition, createEventContext({ ...autumn, ...changes }, parameters))
    .result
}

describe('現在の情報と条件の照合', () => {
  it('年齢・季節・段階・性別のすべてを照合し、候補の配列はORで読む', () => {
    expect(
      check({
        age: { gte: 'P08.age', lt: 3 },
        season: ['春', '秋'],
        stage: ['独り立ち', '若齢期'],
        sex: ['メス'],
      }),
    ).toBe('成立')
    expect(check({ age: { lt: 'P08.age' } })).toBe('不成立')
    expect(check({ season: ['秋'], sex: ['オス'] })).toBe('不成立')
    expect(check({ stage: ['成獣期'] })).toBe('不成立')
  })
  it('栄養と健康の下限を含み上限は含まない', () => {
    expect(check({ nutrition: { gte: 'P16.limit', lt: 51 }, health: { gte: 60 } })).toBe('成立')
    expect(check({ nutrition: { lt: 'P16.limit' } })).toBe('不成立')
    expect(check({ health: { lt: 60 } })).toBe('不成立')
    expect(
      check({ nutrition: { gte: 0, lt: 1 } }, { state: { ...autumn.state, nutrition: 0 } }),
    ).toBe('成立')
  })
  it('現在の森と年度を確認し、false も照合できる', () => {
    expect(
      check({
        life: ['野生'],
        activity: ['活動'],
        nearVillage: false,
        trappingArea: true,
        hasAttractant: false,
        food: ['少'],
        mast: ['凶'],
        winter: ['厳しい'],
      }),
    ).toBe('成立')
    expect(check({ nearVillage: true })).toBe('不成立')
    expect(
      check(
        { nearVillage: false },
        { state: { ...autumn.state, location: { kind: '野生', forestId: 'F-origin' } } },
      ),
    ).toBe('不明')
    expect(check({ mast: ['凶'] }, { annual: { ...autumn.annual!, springT: 5 } })).toBe('不明')
    expect(check({ food: ['少'] }, { annual: { ...autumn.annual!, regionId: 'R-other' } })).toBe(
      '不明',
    )
    expect(
      check(
        { hasAttractant: false },
        { attractants: { ...autumn.attractants!, forestId: 'F-origin' } },
      ),
    ).toBe('不明')
    expect(
      check({ hasAttractant: false }, { attractants: { ...autumn.attractants!, springT: 5 } }),
    ).toBe('不明')
  })
  it('母子の関係、育児、定着、年齢によって単独の条件が変わる', () => {
    expect(
      check({
        mother: ['通常の子別れ済み'],
        reproduction: ['平常'],
        settlement: ['遠くに定着'],
        single: true,
      }),
    ).toBe('成立')
    expect(check({ single: true }, { state: { ...autumn.state, mother: '同行中' } })).toBe('不成立')
    expect(
      check({ single: true }, { state: { ...autumn.state, t: 5, mother: '死亡確認による喪失' } }),
    ).toBe('不成立')
    expect(
      check(
        { single: true },
        {
          state: {
            ...autumn.state,
            reproduction: { kind: '育児', bornAt: 8, bornCount: 2, livingCount: 2 },
          },
        },
      ),
    ).toBe('不成立')
    expect(check({ eligibleForCare: false })).toBe('不明')
    expect(check({ eligibleForCare: false }, { eligibleForCare: false })).toBe('成立')
  })
  it('園の滞在季節数は入園時点から計算し、P23の展示境界を含む', () => {
    const zoo = (enteredAt: number): Partial<EventInput> => ({
      state: { ...autumn.state, location: { kind: '園', facilityId: 'A-zoo', enteredAt } },
    })
    expect(check({ life: ['園'], zooSeasons: { lt: 1 }, firstZooSeason: true }, zoo(11))).toBe(
      '成立',
    )
    expect(check({ displayed: true }, zoo(10))).toBe('不成立')
    expect(check({ displayed: true, zooSeasons: { gte: 2 } }, zoo(9))).toBe('成立')
    expect(() => check({ displayed: true }, zoo(12))).toThrow('入園')
  })
  it('ANDは不成立、ORは成立が不明より優先され、不明が残る場合は項目名を示す', () => {
    const ctx = createEventContext({ ...autumn, annual: undefined }, parameters)
    expect(evaluateCondition({ season: ['秋'], mast: ['豊'] }, ctx)).toEqual({
      result: '不明',
      missing: ['mast'],
    })
    expect(evaluateCondition({ season: ['夏'], mast: ['凶'] }, ctx).result).toBe('不成立')
    expect(evaluateAny([{ mast: ['豊'] }, { season: ['秋'] }], ctx).result).toBe('成立')
    expect(evaluateAny([{ mast: ['豊'] }, { season: ['春'] }], ctx).result).toBe('不明')
    expect(evaluateAny([{ season: ['夏'] }, { season: ['春'] }], ctx).result).toBe('不成立')
  })
})

describe('判定より前の履歴だけを使う', () => {
  const history = [
    {
      t: 11,
      steps: [
        occurred('E09', 1, 'explore'),
        occurred('E09', 3, 'alternative'),
        occurred('E09', 4, 'alternative'),
      ],
    },
    { t: 14, steps: [occurred('E09', 1, 'alternative')] },
    { t: 9, steps: [occurred('E09', 1, 'alternative')] },
    { t: 3, steps: [occurred('E09', 1, 'alternative')] },
  ]
  it('指定結果を絞って数え、最後の発生から経過した季節を照合する', () => {
    expect(
      check(
        {
          history: [
            {
              eventId: 'E09',
              result: 'alternative',
              count: { gte: 'P20.count', lt: 3 },
              elapsed: { gte: 'P20.wait', lt: 3 },
            },
            { eventId: 'E09', result: 'explore', elapsed: { gte: 0, lt: 1 } },
            { eventId: 'E09', count: { gte: 3, lt: 4 } },
          ],
        },
        { history },
      ),
    ).toBe('成立')
    expect(check({ history: [{ eventId: 'E09' }, { eventId: 'E05' }] }, { history })).toBe('不成立')
    expect(check({ history: [{ eventId: 'E09', result: 'missing' }] }, { history })).toBe('不成立')
  })
  it('空の履歴では回数0、経過時点なし。履歴未提供は不明', () => {
    const never: EventCondition = { history: [{ eventId: 'E09', count: { lt: 1 } }] }
    expect(check(never)).toBe('成立')
    expect(check({ history: [{ eventId: 'E09', count: { lt: 1 }, elapsed: { gte: 0 } }] })).toBe(
      '不成立',
    )
    expect(check(never, { history: undefined })).toBe('不明')
  })
  it('再出没はE20→E24の順で、放獣より後の季節に限る', () => {
    const release = (t: number, first: 'E20' | 'E23', order: number) =>
      check(
        { returnVisit: true },
        {
          history: [{ t, steps: [occurred('E24', 2), occurred(first, order)] }],
        },
      )
    expect(release(10, 'E20', 1)).toBe('成立')
    expect(release(10, 'E20', 3)).toBe('不成立')
    expect(release(10, 'E23', 1)).toBe('不成立')
    expect(release(11, 'E20', 1)).toBe('不成立')
    expect(check({ returnVisit: false }, { history: undefined })).toBe('不明')
  })
})

describe('壊れた条件を不明に置き換えない', () => {
  it.each([
    {},
    { season: [] },
    { season: '秋' },
    { season: ['冬眠'] },
    { life: ['誤字'] },
    { history: [{ eventId: 'E09', counts: { gte: 3 } }] },
    { health: { gte: 20, lte: 50 } },
    { history: [] },
    { age: {} },
    { health: { gte: 1, lt: 1 } },
    { nutrition: { lt: -1 } },
    { age: { gte: 1.5 } },
    { health: { lt: Infinity } },
    { age: { lt: 'P16.limit' } },
    { nutrition: { gte: 'P16.delta' } },
    { nutrition: { gte: 'P28.chance' } },
    { health: { lt: 'P99.none' } },
    { history: [{ eventId: 'E09', count: { gte: 4, lt: 3 } }] },
    { typo: true },
  ])('不正な条件 %j を拒否する', (condition) => {
    expect(() => check(condition as EventCondition, { history: undefined })).toThrow()
  })
})
