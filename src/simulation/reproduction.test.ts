import { describe, expect, it, vi } from 'vitest'
import { trialBearConditionConfig } from '../data/bearCondition'
import type { EventParameters } from '../data/eventParameters'
import { trialLottery as config } from '../data/events'
import type { BearState, Reproduction } from '../types/bear'
import type { Sex } from '../types/common'
import { applyConditionEffects, updateSeasonCondition } from './bearCondition'
import { appendStep, pastEvents } from './eventHistory'
import { collectCandidates, drawOptionalEvent } from './eventLottery'
import { autumn, occurred } from './eventTestData'
import { createRandomStreams } from './random'
import {
  getCubStatus,
  resolveBirth,
  resolveEncounter,
  resolveImplantation,
  updateFamily,
} from './reproduction'
import type { ReproductionInput } from './reproduction'
import { advanceSeason, getAge, getEnvironmentSpringT, getSeason } from './time'

const waiting = { kind: '着床待ち', matedAt: 18 } as const
const pregnant = { kind: '妊娠', implantedAt: 19 } as const
const family = { kind: '育児', bornAt: 20, bornCount: 2, livingCount: 2 } as const
const normal = { kind: '平常' } as const
const noDraw = () => {
  throw new Error('不要な乱数を消費しました')
}

function season(
  t: number,
  reproduction: Reproduction = normal,
  changes: Partial<BearState> = {},
): ReproductionInput {
  const springT = getEnvironmentSpringT(t)
  return {
    ...autumn,
    history: [],
    order: 1,
    state: { ...autumn.state, nutrition: 60, health: 60, t, reproduction, ...changes },
    activity: getSeason(t) === '冬' ? '冬眠' : '活動',
    annual:
      springT === undefined
        ? undefined
        : {
            regionId: 'R-next',
            springT,
            food: '並',
            mast: '凶',
            winter: '通常',
          },
  }
}

function nextSeason(input: ReproductionInput): ReproductionInput {
  const state = advanceSeason(input.state)
  return { ...season(state.t), state, profile: input.profile, history: input.history }
}

function withSettings(entries: EventParameters['entries']) {
  return {
    ...config,
    parameters: { useTrial: true, entries: { ...config.parameters.entries, ...entries } },
  }
}

function encounterCandidate(input: ReproductionInput) {
  return collectCandidates(input, config).candidates.find(
    (item) => item.kind === 'イベント' && item.eventId === 'E14',
  )
}
const encounter = drawOptionalEvent(() => 0.4, season(18), config)
const lastStep = (input: ReproductionInput) => input.history.at(-1)?.steps.at(-1)

describe('E14の任意枠と交尾の判定', () => {
  it.each([
    ['オス', 10, false],
    ['オス', 14, true],
    ['メス', 14, false],
    ['メス', 18, true],
    ['オス', 62, true],
    ['メス', 62, true],
  ] as const)('%sのt=%iで成長段階から出会いの可否を決める', (sex: Sex, t, eligible) => {
    const input = { ...season(t), profile: { ...autumn.profile, sex } }
    expect(Boolean(encounterCandidate(input))).toBe(eligible)
    if (eligible) expect(encounterCandidate(input)).toMatchObject({ baseWeight: 10, weight: 10 })
  })

  it('成熟年齢の変更に追従し、未実装の専用処理は解禁しない', () => {
    const input = season(18)
    const growth = { ...input.growth, maturityAge: { オス: 3, メス: 5 } }
    expect(encounterCandidate({ ...input, growth })).toBeUndefined()
    const events = config.events.map((item) =>
      item.status === 'MVP候補' && item.id === 'E14'
        ? { ...item, resolution: { kind: '専用', handler: 'visit' } as const }
        : item,
    )
    expect(collectCandidates(input, { ...config, events }).excluded).toContainEqual({
      eventId: 'E14',
      reason: '専用処理未実装',
    })
  })

  const summer = season(18)
  it.each([
    season(17),
    season(19),
    season(20),
    { ...summer, activity: '冬眠' as const },
    season(18, normal, { mother: '同行中' }),
    season(18, waiting),
    season(18, pregnant),
    season(22, family),
    season(18, normal, { nutrition: 39 }),
    season(18, normal, { health: 39 }),
    season(18, normal, { location: { kind: '園', facilityId: 'A-zoo', enteredAt: 15 } }),
    season(18, normal, {
      location: { kind: '保護', facilityId: 'A-care', enteredAt: 15, returnForestId: 'F-next' },
    }),
    { ...summer, optionalSlotUsed: true },
  ])('出会いの条件外では候補から外れ、別の抽選結果を渡しても交尾しない %#', (input) => {
    expect(encounterCandidate(input)).toBeUndefined()
    expect(resolveEncounter(noDraw, input, encounter, config)).toBe(input)
  })

  it('栄養・健康40は対象。E14以外や静かな季節では交尾の乱数を消費しない', () => {
    const input = season(18, normal, { nutrition: 40, health: 40 })
    expect(encounterCandidate(input)).toBeDefined()
    for (const value of [0, 0.99]) {
      const choice = drawOptionalEvent(() => value, input, config)
      expect(resolveEncounter(noDraw, input, choice, config)).toBe(input)
    }
  })

  it.each([
    ['メス', 0.7499, 'mated', waiting],
    ['メス', 0.75, 'encounter', normal],
    ['オス', 0.1, 'mated', normal],
    ['オス', 0.75, 'encounter', normal],
  ] as const)('%sで乱数が%sなら%sを1回だけ残す', (sex, value, key, expected) => {
    const input = { ...summer, profile: { ...summer.profile, sex } }
    const life = vi.fn(() => value)
    const output = resolveEncounter(life, input, encounter, config)
    expect(output.state).toStrictEqual({ ...input.state, reproduction: expected })
    expect(output.optionalSlotUsed).toBe(true)
    expect(lastStep(output)).toMatchObject({
      kind: 'イベント',
      eventId: 'E14',
      routeKey: 'encounter',
      result: { key },
      before: { phase: '任意枠', reproduction: normal },
      after: { reproduction: expected },
    })
    expect(resolveEncounter(life, output, encounter, config)).toBe(output)
    expect(life).toHaveBeenCalledTimes(1)
    expect(input.history).toHaveLength(0)
  })
})

describe('秋末の着床と冬の出産', () => {
  it.each([
    [54, 40, 0, false, 0],
    [55, 39, 0, false, 0],
    [55, 40, 0.7999, true, 1],
    [55, 40, 0.8, false, 1],
  ] as const)('P25 栄養%i・健康%i・乱数%s', (nutrition, health, value, success, draws) => {
    const input = season(19, waiting, { nutrition, health })
    const life = vi.fn(() => value)
    const output = resolveImplantation(life, input, config)
    expect(output.state.reproduction).toStrictEqual(success ? pregnant : normal)
    expect(output.optionalSlotUsed).toBe(false)
    expect(lastStep(output)).toMatchObject(
      success
        ? {
            kind: 'イベント',
            eventId: 'E15',
            before: { reproduction: waiting },
            after: { reproduction: pregnant },
          }
        : { kind: '内部処理', action: '繁殖判定', reproductionResult: '着床不成立' },
    )
    expect(resolveImplantation(life, output, config)).toBe(output)
    expect(life).toHaveBeenCalledTimes(draws)
    if (!success) {
      const winter = nextSeason(output)
      expect(resolveBirth(noDraw, winter, config)).toBe(winter)
      expect(resolveImplantation(noDraw, winter, config)).toBe(winter)
    }
  })

  it.each([
    [29, 30, 0, false, 0],
    [30, 29, 0, false, 0],
    [30, 30, 0.8499, true, 2],
    [30, 30, 0.85, false, 1],
  ] as const)('P26 栄養%i・健康%i・乱数%s', (nutrition, health, value, success, draws) => {
    const input = season(20, pregnant, { nutrition, health })
    const life = vi.fn(() => value)
    const output = resolveBirth(life, input, config)
    expect(output.state.reproduction).toStrictEqual(success ? family : normal)
    expect(output.optionalSlotUsed).toBe(false)
    expect(lastStep(output)).toMatchObject(
      success
        ? { kind: 'イベント', eventId: 'E16', result: { details: { bornCount: 2 } } }
        : { kind: '内部処理', action: '繁殖判定', reproductionResult: '出産不成立' },
    )
    expect(resolveBirth(life, output, config)).toBe(output)
    expect(life).toHaveBeenCalledTimes(draws)
  })

  it.each([
    [0, 1],
    [0.44999, 1],
    [0.45, 2],
    [0.94999, 2],
    [0.95, 3],
    [0.99999, 3],
  ])('母の一腹の重み45・50・5で乱数%sなら%i頭', (value, count) => {
    const life = vi.fn(() => value).mockReturnValueOnce(0)
    const output = resolveBirth(life, season(20, pregnant), config)
    expect(output.state.reproduction).toStrictEqual({
      kind: '育児',
      bornAt: 20,
      bornCount: count,
      livingCount: count,
    })
    expect(updateFamily(noDraw, output, config)).toBe(output)
  })

  it('異なる年度の交尾・直前でない着床を使い回さない', () => {
    const stale = season(19, { ...waiting, matedAt: 14 })
    expect(resolveImplantation(noDraw, stale, config).state.reproduction).toEqual(normal)
    const old = season(20, { ...pregnant, implantedAt: 15 })
    expect(resolveBirth(noDraw, old, config).state.reproduction).toEqual(normal)
    for (const input of [season(19), season(20), season(20, waiting), season(19, pregnant)]) {
      expect(resolveImplantation(noDraw, input, config)).toBe(input)
      expect(resolveBirth(noDraw, input, config)).toBe(input)
    }
  })

  it('冬の更新で栄養が30を下回ると出産しない', () => {
    const input = season(20, pregnant, { nutrition: 49 })
    const { state } = updateSeasonCondition(input, trialBearConditionConfig)
    expect(state.nutrition).toBe(29)
    expect(lastStep(resolveBirth(noDraw, { ...input, state }, config))).toMatchObject({
      reproductionResult: '出産不成立',
    })
  })
})

describe('一腹ごとの子育て', () => {
  it.each([0, 1, 2, 3, 4, 5, 6])('出産から%i季節の子を本人と区別する', (elapsed) => {
    const input = season(20 + elapsed, family)
    expect(getCubStatus(input)).toEqual({
      elapsed,
      age: Math.floor(elapsed / 4),
      nursing: elapsed <= 1,
      independent: elapsed === 6,
    })
    const life = vi.fn(() => 0.04)
    const output = updateFamily(life, input, config)
    if (elapsed === 0) expect(output).toBe(input)
    else if (elapsed === 6) {
      expect(output.state.reproduction).toEqual(normal)
      expect(lastStep(output)).toMatchObject({ reproductionResult: '子別れ' })
    } else {
      expect(lastStep(output)).toMatchObject({ reproductionResult: '喪失なし' })
      expect(output.state.reproduction).toEqual(family)
    }
    expect(updateFamily(life, output, config)).toBe(output)
    expect(life).toHaveBeenCalledTimes(elapsed > 0 && elapsed < 6 ? 1 : 0)
  })

  it('4%未満で1頭ずつ失い、最後の1頭を失ったときだけ育児を終える', () => {
    const first = updateFamily(() => 0.03999, season(21, family), config)
    expect(first.state.reproduction).toEqual({ ...family, livingCount: 1 })
    expect(lastStep(first)).toMatchObject({ reproductionResult: '一部喪失' })
    expect(updateFamily(noDraw, first, config)).toBe(first)
    const second = updateFamily(() => 0, nextSeason(first), config)
    expect(second.state.reproduction).toEqual(normal)
    expect(lastStep(second)).toMatchObject({
      kind: '内部処理',
      reproductionResult: '全頭喪失',
      before: { reproduction: { bornCount: 2, livingCount: 1 } },
    })
    expect(getCubStatus(second)).toBeUndefined()
    expect(updateFamily(noDraw, second, config)).toBe(second)
    expect(encounterCandidate(second)).toBeDefined()
    expect(pastEvents(second.history, 22, second.order)).toEqual([])
  })

  it('育児中の不正な時点や頭数をそのまま使わない', () => {
    for (const changes of [
      { bornAt: 19 },
      { bornAt: 24 },
      { bornCount: 1.5 },
      { livingCount: 3 },
      { livingCount: 0 },
    ]) {
      const input = season(21, { ...family, ...changes })
      expect(() => updateFamily(noDraw, input, config)).toThrow(RangeError)
    }
  })
})

describe('進行の打ち切りと設定の検証', () => {
  it('今季の記録を上書きせず、記録済みの任意枠から交尾を再判定しない', () => {
    const history = appendStep([], 18, occurred('E14', 1, 'encounter', '任意枠'))
    const input = { ...season(18), history, order: 2 }
    expect(resolveEncounter(noDraw, input, encounter, config)).toBe(input)
    expect(() => appendStep(history, 18, occurred('E14', 1))).toThrow('順番')
    expect(() => appendStep(history, 17, occurred('E05'))).toThrow('過去')
    expect(history[0].steps).toHaveLength(1)
  })

  it('後続のE15・E16は任意枠で有効化を指定しても抽選しない', () => {
    const result = drawOptionalEvent(noDraw, season(19, waiting), {
      ...config,
      enabledIds: ['E15', 'E16'],
    })
    expect(result.optionalSlot).toBe('候補なし')
  })

  it.each([
    { status: '終了' as const },
    { nutrition: 0 },
    { health: 0 },
    { location: { kind: '園', facilityId: 'A-zoo', enteredAt: 16 } as const },
    {
      location: {
        kind: '保護',
        facilityId: 'A-care',
        enteredAt: 15,
        returnForestId: 'F-next',
      } as const,
    },
  ])('終了・枯渇・施設では処理を進めず子の将来も決めない %#', (overrides) => {
    function inputAt(t: number, stage: Reproduction) {
      return overrides.status === '終了'
        ? { ...season(t, stage), status: overrides.status }
        : season(t, stage, overrides)
    }
    const summer = inputAt(18, normal)
    expect(resolveEncounter(noDraw, summer, encounter, config)).toBe(summer)
    const fall = inputAt(19, waiting)
    expect(resolveImplantation(noDraw, fall, config)).toBe(fall)
    const winter = inputAt(20, pregnant)
    expect(resolveBirth(noDraw, winter, config)).toBe(winter)
    const spring = inputAt(21, family)
    expect(updateFamily(noDraw, spring, config)).toBe(spring)
    expect(getCubStatus(spring)).toBeUndefined()
    expect(spring.state.reproduction).toEqual(family)
  })

  it('オスには着床・出産・育児を適用しない', () => {
    const profile = { ...autumn.profile, sex: 'オス' } as const
    for (const input of [season(19, waiting), season(20, pregnant), season(21, family)]) {
      const male = { ...input, profile }
      expect(resolveImplantation(noDraw, male, config)).toBe(male)
      expect(resolveBirth(noDraw, male, config)).toBe(male)
      expect(updateFamily(noDraw, male, config)).toBe(male)
    }
  })

  it('未確定、範囲外、単位違い、重みの合計0では乱数を使わず設定エラーにする', () => {
    const input = season(21, family)
    for (const entry of [
      { kind: '確率', unit: '0〜1', status: '未確定' },
      { kind: '確率', unit: '0〜1', status: '確定', value: 1.01 },
      { kind: '確率', unit: '点', status: '確定', value: 0.5 },
    ] as const) {
      expect(() => updateFamily(noDraw, input, withSettings({ 'P27.lossChance': entry }))).toThrow(
        /設定|確率/,
      )
    }
    const zero = { kind: '重み', unit: '相対値', status: '確定', value: 0 } as const
    const invalid = withSettings({ 'P05.oneCub': zero, 'P05.twoCubs': zero, 'P05.threeCubs': zero })
    expect(() => resolveBirth(noDraw, season(20, pregnant), invalid)).toThrow('正の重み')
    expect(() => resolveBirth(noDraw, season(20, pregnant), { ...config, events: [] })).toThrow(
      'E16',
    )
  })

  it('確率と重みが固定なら、交尾・着床・出産に乱数を使わない', () => {
    const certain = { kind: '確率', unit: '0〜1', status: '確定', value: 1 } as const
    const zero = { kind: '重み', unit: '相対値', status: '確定', value: 0 } as const
    const custom = withSettings({
      'P24.matingChance': certain,
      'P25.implantationChance': certain,
      'P26.birthChance': certain,
      'P05.oneCub': zero,
      'P05.twoCubs': zero,
    })
    const start = resolveEncounter(noDraw, season(18), encounter, custom)
    const fall = resolveImplantation(noDraw, nextSeason(start), custom)
    const winter = resolveBirth(noDraw, nextSeason(fall), custom)
    expect(winter.state.reproduction).toEqual({ ...family, bornCount: 3, livingCount: 3 })
  })
})

describe('出会いから子別れまでの連携', () => {
  it('夏の出会い、秋の採食後の着床、冬の出産、一部喪失、子別れと再参加を記録する', () => {
    const initial = {
      ...season(18, normal, { nutrition: 48 }),
      history: [{ t: 17, steps: [occurred('E05')] }],
      order: 2,
    }
    const original = structuredClone(initial)
    function update(input: ReproductionInput) {
      const { state } = updateSeasonCondition(input, trialBearConditionConfig)
      return { ...input, state }
    }
    const summer = update(initial)
    const selection = drawOptionalEvent(() => 0.4, summer, config)
    const start = resolveEncounter(() => 0.3, summer, selection, config)
    expect(start.state.reproduction).toEqual(waiting)
    const fall = update(nextSeason(start))
    expect(fall.state.nutrition).toBe(52)
    const meal = drawOptionalEvent(() => 0, fall, config)
    expect(meal).toMatchObject({ eventId: 'E09' })
    const fed = applyConditionEffects(
      fall.state,
      [{ op: 'addNutrition', ref: 'P17.alternativeGain' }],
      trialBearConditionConfig,
    )
    expect(fed.nutrition).toBe(58)
    const implanted = resolveImplantation(
      () => 0.7,
      { ...fall, state: fed, optionalSlotUsed: true },
      config,
    )
    expect(implanted.state.reproduction).toEqual(pregnant)
    expect(lastStep(implanted)?.before.nutrition).toBe(58)
    const winter = update(nextSeason(implanted))
    const born = resolveBirth(vi.fn(() => 0.5).mockReturnValueOnce(0.2), winter, config)
    expect(born.state.reproduction).toEqual(family)
    const beforeCare = structuredClone(born)
    function raiseCubs(mast: '凶' | '並') {
      let current = born
      const life = vi.fn(() => 0.5).mockReturnValueOnce(0)
      for (let t = 21; t <= 26; t++) {
        const next = nextSeason(current)
        const annual = next.annual && { ...next.annual, mast }
        current = update(updateFamily(life, { ...next, annual }, config))
        if (t < 26) expect(encounterCandidate(current)).toBeUndefined()
      }
      expect(life).toHaveBeenCalledTimes(5)
      return current
    }
    // 子別れが済んでも、凶作が続いて栄養が足りなければ再参加できない。
    const hungry = raiseCubs('凶')
    expect(hungry.state).toMatchObject({ nutrition: 34, reproduction: normal })
    expect(encounterCandidate(hungry)).toBeUndefined()
    const current = raiseCubs('並')
    expect(current.state.nutrition).toBe(46)
    expect(encounterCandidate(current)).toBeDefined()
    expect(current.state.mother).toBe('通常の子別れ済み')
    expect(current.optionalSlotUsed).toBe(false)
    expect(current.history.at(-1)).toMatchObject({
      t: 26,
      steps: [
        {
          kind: '内部処理',
          action: '家族の変化',
          reproductionResult: '子別れ',
          before: { reproduction: { bornAt: 20, bornCount: 2, livingCount: 1 } },
          after: { reproduction: normal },
        },
      ],
    })
    const again = resolveEncounter(
      () => 0,
      current,
      drawOptionalEvent(() => 0.4, current, config),
      config,
    )
    expect(again.state.reproduction).toEqual({ kind: '着床待ち', matedAt: 26 })
    expect(again.history.at(-1)?.steps.map((step) => step.order)).toEqual([1, 2])
    const events = pastEvents(again.history, 26, again.order)
    expect(events?.map(({ eventId }) => eventId)).toEqual(['E05', 'E14', 'E15', 'E16', 'E14'])
    expect(
      events?.filter((event) => event.eventId === 'E16').map((event) => getAge(event.t)),
    ).toEqual([5])
    expect(initial).toStrictEqual(original)
    expect(born).toStrictEqual(beforeCare)
    expect(current.history.at(-1)?.steps).toHaveLength(1)
    expect(lastStep(born)?.before).not.toHaveProperty('t')
  })

  it('同じシードで抽選・交尾・着床・出産と家族の履歴が再現できる', () => {
    function run() {
      const { life } = createRandomStreams('22')
      const input = season(18)
      const result = drawOptionalEvent(life, input, config)
      const summer = resolveEncounter(life, input, result, config)
      const fall = resolveImplantation(life, nextSeason(summer), config)
      const winter = resolveBirth(life, nextSeason(fall), config)
      return updateFamily(life, nextSeason(winter), config)
    }
    const first = run()
    expect(first.state.reproduction).toEqual(family)
    expect(first.history).toHaveLength(4)
    expect(run()).toStrictEqual(first)
  })
})
