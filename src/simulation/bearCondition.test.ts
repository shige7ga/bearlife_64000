import { describe, expect, it } from 'vitest'
import { trialBearConditionConfig as config } from '../data/bearCondition'
import type { BearConditionConfig } from '../data/bearCondition'
import { trialEvents, trialLottery } from '../data/events'
import { trialGrowthConfig as growth } from '../data/growth'
import { trialInitialConfig } from '../data/initialProfile'
import type { BearState } from '../types/bear'
import type { EventId } from '../types/common'
import type { AnnualEnvironment } from '../types/environment'
import type { EventEffect } from '../types/event'
import { applyConditionEffects, isConditionDepleted, updateSeasonCondition } from './bearCondition'
import { createEventContext, evaluateCondition } from './eventConditions'
import type { EventInput } from './eventConditions'
import { drawOptionalEvent } from './eventLottery'
import { createInitialProfile } from './initialProfile'
import { createRandomStreams } from './random'
import { advanceSeason, getEnvironmentSpringT } from './time'

const birth = createInitialProfile(createRandomStreams('42').life, trialInitialConfig)

function season(
  t: number,
  changes: Partial<BearState> = {},
  environment: Partial<AnnualEnvironment> = {},
) {
  const springT = getEnvironmentSpringT(t)
  if (springT === undefined) throw new Error('誕生した冬は出生時の入力を使う')
  const annual: AnnualEnvironment = {
    regionId: birth.forest.regionId,
    springT,
    food: '並',
    mast: '並',
    winter: '通常',
    ...environment,
  }
  return { ...birth, growth, state: { ...birth.state, ...changes, t }, annual }
}

// 実際の試作定義から、結果が決まった後の効果だけを取り出す。
function effectsOf(id: EventId, key?: string) {
  const resolution = trialEvents.find((event) => event.id === id)?.resolution
  if (resolution?.kind === '固定') return resolution.effects
  if (resolution?.kind === '選択') {
    const outcome = resolution.options.find((option) => option.key === key)
    if (outcome) return outcome.effects
  }
  throw new Error(`結果が見つかりません: ${id} ${key}`)
}

describe('野生の季節更新', () => {
  it('誕生時は年間環境がなくても初期値を保ち、最初の春から更新する', () => {
    const winter = updateSeasonCondition({ ...birth, growth }, config)
    expect(winter).toStrictEqual({ state: birth.state })
    expect(winter.state).toMatchObject({ t: 0, nutrition: 60, health: 80 })
    const spring = updateSeasonCondition(
      { ...season(1), state: advanceSeason(winter.state) },
      config,
    )
    expect(spring.state).toMatchObject({ t: 1, nutrition: 64, health: 82 })
  })

  it.each([
    [1, { food: '多' }, 68],
    [1, { food: '並' }, 64],
    [1, { food: '少' }, 60],
    [2, { food: '多' }, 60],
    [2, { food: '並' }, 56],
    [2, { food: '少' }, 52],
    [3, { mast: '豊' }, 92],
    [3, { mast: '並' }, 80],
    [3, { mast: '凶' }, 68],
    [4, { winter: '通常' }, 40],
    [4, { winter: '厳しい' }, 36],
  ] as const)('t=%i・%j の補正で栄養60から%iになる', (t, environment, expected) => {
    expect(updateSeasonCondition(season(t, {}, environment), config).state.nutrition).toBe(expected)
  })

  it.each([
    [49, 57],
    [50, 54],
    [51, 55],
  ])('春の回復は開始時の栄養%iで判定する', (nutrition, expected) => {
    expect(updateSeasonCondition(season(1, { nutrition }), config).state.nutrition).toBe(expected)
  })

  it('春の回復・食料・孤立を合算し、独立の節目から孤立の減点を止める', () => {
    const mother = '死亡確認による喪失'
    const spring = season(5, { nutrition: 49, mother }, { food: '多' })
    expect(updateSeasonCondition(spring, config).state).toMatchObject({ nutrition: 53, health: 82 })
    expect(updateSeasonCondition(season(6, { mother }), config).state.nutrition).toBe(56)
    expect(updateSeasonCondition(season(4, { mother }), config).state.nutrition).toBe(32)
    expect(
      updateSeasonCondition(season(2, { mother: '通常の子別れ済み' }), config).state.nutrition,
    ).toBe(56)
    const early = { ...season(5, { mother }), growth: { ...growth, independenceT: 5 } }
    expect(updateSeasonCondition(early, config).state.nutrition).toBe(64)
  })

  it('上限・下限をまたぐ基礎増減も最終合計だけを丸める', () => {
    const autumn = season(3, { nutrition: 90 }, { mast: '凶' })
    expect(updateSeasonCondition(autumn, config).state.nutrition).toBe(98)
    const summer = season(2, { nutrition: 2 }, { food: '多' })
    expect(updateSeasonCondition(summer, config).state.nutrition).toBe(2)
    expect(
      updateSeasonCondition(season(3, { nutrition: 95, health: 99 }), config).state,
    ).toMatchObject({ nutrition: 100, health: 100 })
    expect(
      updateSeasonCondition(season(4, { nutrition: 5, health: 3 }), config).state,
    ).toMatchObject({ nutrition: 0, health: 0 })
  })

  it.each([
    [33, 29, 74],
    [34, 30, 80],
    [53, 49, 80],
    [54, 50, 82],
  ])('夏に栄養%iから%iになった場合に健康は%iになる', (start, nutrition, health) => {
    expect(updateSeasonCondition(season(2, { nutrition: start }), config).state).toMatchObject({
      nutrition,
      health,
    })
  })

  it('栄養不足が連続すると健康が季節ごとに悪化する', () => {
    const spring = updateSeasonCondition(season(1, { nutrition: 15 }), config)
    expect(spring.state).toMatchObject({ nutrition: 23, health: 74 })
    const summer = updateSeasonCondition(
      { ...season(2), state: advanceSeason(spring.state) },
      config,
    )
    expect(summer.state).toMatchObject({ nutrition: 19, health: 68 })
  })

  it('E18は冬の減算前に判定し、追加の減点をしない', () => {
    expect(updateSeasonCondition(season(4, { nutrition: 49 }), config)).toMatchObject({
      trigger: '越冬前の蓄え不足',
      state: { nutrition: 29, health: 74 },
    })
    const harsh = updateSeasonCondition(season(4, { nutrition: 50 }, { winter: '厳しい' }), config)
    expect(harsh.trigger).toBeUndefined()
    expect(harsh.state).toMatchObject({ nutrition: 26, health: 74 })
    expect(updateSeasonCondition(season(3, { nutrition: 20 }), config).trigger).toBeUndefined()
    expect(
      updateSeasonCondition({ ...birth, growth, state: { ...birth.state, nutrition: 20 } }, config)
        .trigger,
    ).toBeUndefined()
  })

  it('同じ入力から同じ状態を返し、時刻・家族・所在地・繁殖状態や入力を変えない', () => {
    const input = season(23, {
      mother: '通常の子別れ済み',
      reproduction: { kind: '育児', bornAt: 20, bornCount: 2, livingCount: 1 },
    })
    const before = structuredClone(input)
    const result = updateSeasonCondition(input, config)
    expect(result.state).not.toBe(input.state)
    expect(result.state).toStrictEqual({ ...before.state, nutrition: 80, health: 82 })
    expect(updateSeasonCondition(input, config)).toStrictEqual(result)
    expect(input).toStrictEqual(before)
  })
})

describe('保護と園ではP19だけを使う', () => {
  const care = {
    kind: '保護',
    facilityId: 'A-care',
    returnForestId: 'F-origin',
    enteredAt: 3,
  } as const
  const zoo = { kind: '園', facilityId: 'A-zoo', enteredAt: 4 } as const

  it('保護された季節に野生の更新と治療を重ねず、翌冬から回復する', () => {
    const wild = updateSeasonCondition(season(3, { nutrition: 10 }), config)
    const admission = { ...wild.state, location: care }
    expect(
      updateSeasonCondition({ ...birth, growth, state: admission }, config).state,
    ).toStrictEqual(admission)
    const next = updateSeasonCondition(
      { ...birth, growth, state: advanceSeason(admission) },
      config,
    )
    expect(next.trigger).toBeUndefined()
    expect(next.state).toMatchObject({ t: 4, nutrition: 38, health: 90 })
    const high = season(5, { location: care, nutrition: 96, health: 95 })
    expect(updateSeasonCondition(high, config).state).toMatchObject({ nutrition: 100, health: 100 })
  })

  it.each([
    [20, 25],
    [65, 70],
    [69, 70],
    [70, 70],
    [71, 70],
    [75, 70],
    [95, 90],
  ])('入園初季の冬も栄養%iから%iに近づけ、健康は3だけ回復する', (nutrition, expected) => {
    const input = season(4, { nutrition, location: zoo }, { winter: '厳しい' })
    const result = updateSeasonCondition(input, config)
    expect(result.trigger).toBeUndefined()
    expect(result.state).toMatchObject({ nutrition: expected, health: 83 })
  })

  it('入園翌季以降も食料や年間環境を必要としない', () => {
    const state = { ...birth.state, t: 5, health: 99, location: zoo }
    expect(
      updateSeasonCondition({ profile: birth.profile, growth, state }, config).state,
    ).toMatchObject({ nutrition: 65, health: 100 })
  })
})

describe('確定したイベントの点数効果', () => {
  it.each(['E05', 'E06', 'E08'] as const)('%sの追加点は直前の栄養70未満に限る', (id) => {
    const effects = effectsOf(id)
    const state = season(3, { nutrition: 69 }).state
    expect(applyConditionEffects(state, effects, config)).toStrictEqual({ ...state, nutrition: 73 })
    const full = { ...state, nutrition: 70 }
    expect(applyConditionEffects(full, effects, config)).toStrictEqual(full)
  })

  it('E09は代替食なら+6、遠出なら0。通常採食の70点制限は使わない', () => {
    const state = season(3, { nutrition: 78 }).state
    expect(applyConditionEffects(state, effectsOf('E09', 'alternative'), config).nutrition).toBe(84)
    expect(applyConditionEffects(state, effectsOf('E09', 'explore'), config)).toStrictEqual(state)
    expect(
      applyConditionEffects({ ...state, nutrition: 99 }, effectsOf('E09', 'alternative'), config)
        .nutrition,
    ).toBe(100)
  })

  it.each(['accident', 'illness'])('E32の%sは健康だけを24減らし、0で止める', (key) => {
    const state = season(3).state
    const effects = effectsOf('E32', key)
    expect(applyConditionEffects(state, effects, config)).toStrictEqual({ ...state, health: 56 })
    const depleted = applyConditionEffects(
      { ...state, health: 23 },
      [...effects, ...effectsOf('E05')],
      config,
    )
    expect(depleted).toStrictEqual({ ...state, health: 0 })
    expect(isConditionDepleted(depleted)).toBe(true)
  })

  it('季節の更新後に採食で栄養が50を超えても、同季の健康を再計算しない', () => {
    const { state } = updateSeasonCondition(season(2, { nutrition: 53 }), config)
    expect(state).toMatchObject({ nutrition: 49, health: 80 })
    const after = applyConditionEffects(state, effectsOf('E06'), config)
    expect(after).toStrictEqual({ ...state, nutrition: 53 })
    expect(state.nutrition).toBe(49)
  })

  it('採食の境界は各効果の直前に確認し、栄養が0になれば以降の効果を止める', () => {
    const state = season(2, { nutrition: 69 }).state
    const food = effectsOf('E06')
    expect(applyConditionEffects(state, [...food, ...food], config).nutrition).toBe(73)

    // 減算の確認用。実際のイベントや試作設定には追加しない。
    const custom: BearConditionConfig = {
      ...config,
      parameters: {
        ...config.parameters,
        entries: {
          ...config.parameters.entries,
          'P17.testLoss': { kind: '点数', unit: '点', status: '確定', value: -5 },
        },
      },
    }
    const effects: EventEffect[] = [{ op: 'addNutrition', ref: 'P17.testLoss' }, ...food]
    const result = applyConditionEffects({ ...state, nutrition: 4 }, effects, custom)
    expect(result).toStrictEqual({ ...state, nutrition: 0 })
  })

  it('各効果の直後に上下限を適用し、母子関係や誘引物には触れない', () => {
    const custom = {
      ...config,
      parameters: {
        ...config.parameters,
        entries: {
          ...config.parameters.entries,
          'P18.testGain': { kind: '点数', unit: '点', status: '確定', value: 10 },
        },
      },
    } as const
    const effects: EventEffect[] = [
      { op: 'setMother', value: '死亡確認による喪失' },
      { op: 'setAttractant', value: false },
      { op: 'addHealth', ref: 'P18.testGain' },
      ...effectsOf('E32', 'illness'),
    ]
    const state = season(2, { health: 99 }).state
    const before = structuredClone({ state, effects, custom })
    const result = applyConditionEffects(state, effects, custom)
    expect(result).toStrictEqual({ ...state, health: 76 })
    expect(applyConditionEffects(state, effects, custom)).toStrictEqual(result)
    expect({ state, effects, custom }).toStrictEqual(before)
  })
})

describe('時間管理・任意抽選への接続', () => {
  it('設計書の凶作の秋を再現し、季節更新後の状態で抽選、代替食の後に越冬する', () => {
    const input: EventInput = {
      ...season(3, { nutrition: 50 }, { mast: '凶' }),
      activity: '活動',
      status: '進行中',
      optionalSlotUsed: false,
      order: 1,
      history: [],
    }
    const { state } = updateSeasonCondition(input, config)
    expect(state).toMatchObject({ t: 3, nutrition: 58, health: 82 })
    const result = drawOptionalEvent(() => 0, { ...input, state }, trialLottery)
    if (result.optionalSlot !== 'イベント選択') throw new Error('候補が選ばれていません')
    expect(result.eventId).toBe('E09')
    const fed = applyConditionEffects(state, effectsOf(result.eventId, 'alternative'), config)
    expect(fed).toMatchObject({ t: 3, nutrition: 64, health: 82 })
    const context = createEventContext({ ...input, state: fed }, trialLottery.parameters)
    expect(evaluateCondition({ nutrition: { gte: 64 }, health: { gte: 82 } }, context).result).toBe(
      '成立',
    )
    const winter = updateSeasonCondition({ ...input, state: advanceSeason(fed) }, config)
    expect(winter.state).toMatchObject({ t: 4, nutrition: 44, health: 82 })
    expect(winter.trigger).toBeUndefined()
  })

  it.each([
    { nutrition: 2, health: 60 },
    { nutrition: 22, health: 5 },
  ])('枯渇したら任意抽選や回復を進めない %j', (points) => {
    const { state } = updateSeasonCondition(season(2, points), config)
    expect(isConditionDepleted(state)).toBe(true)
    const input: EventInput = {
      ...season(2),
      state,
      activity: '活動',
      status: '進行中',
      optionalSlotUsed: false,
      order: 1,
      history: [],
    }
    const result = drawOptionalEvent(
      () => {
        throw new Error('不要な抽選')
      },
      input,
      trialLottery,
    )
    expect(result).toMatchObject({ optionalSlot: '対象外', reason: '栄養または健康の枯渇' })
    expect(updateSeasonCondition(input, config).state).toStrictEqual(state)
    expect(applyConditionEffects(state, effectsOf('E06'), config)).toStrictEqual(state)
  })

  it('設定変更を季節更新・イベント効果に反映し、元の試作用設定は保つ', () => {
    const custom: BearConditionConfig = {
      ...config,
      base: { ...config.base, 夏: 2 },
      parameters: {
        ...config.parameters,
        entries: {
          ...config.parameters.entries,
          'P17.forageGain': { kind: '点数', unit: '点', status: '確定', value: 5 },
        },
      },
    }
    const { state } = updateSeasonCondition(season(2), custom)
    expect(state.nutrition).toBe(62)
    expect(applyConditionEffects(state, effectsOf('E06'), custom).nutrition).toBe(67)
    expect(applyConditionEffects(state, effectsOf('E06'), config).nutrition).toBe(66)
  })
})

describe('状態値・環境・設定の入力検証', () => {
  it.each([-1, 101, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    '不正な点数 %s は補正せず拒否する',
    (value) => {
      for (const changes of [{ nutrition: value }, { health: value }]) {
        const input = season(1, changes)
        expect(() => updateSeasonCondition(input, config)).toThrow(RangeError)
        expect(() => applyConditionEffects(input.state, [], config)).toThrow(RangeError)
      }
    },
  )
  it('野生では森・地域・環境年度の欠落や不一致をエラーにする', () => {
    const input = season(4)
    expect(() => updateSeasonCondition({ ...input, annual: undefined }, config)).toThrow('年間環境')
    expect(() => updateSeasonCondition({ ...input, forest: undefined }, config)).toThrow('年間環境')
    expect(() =>
      updateSeasonCondition({ ...input, forest: { ...input.forest, id: 'F-else' } }, config),
    ).toThrow('年間環境')
    expect(() => updateSeasonCondition(season(4, {}, { regionId: 'R-other' }), config)).toThrow(
      '年間環境',
    )
    expect(() => updateSeasonCondition(season(4, {}, { springT: 5 }), config)).toThrow('年間環境')
    expect(() => updateSeasonCondition(season(2, {}, { food: undefined }), config)).toThrow(
      '夏の年間環境',
    )
    expect(() => updateSeasonCondition(season(3, {}, { mast: undefined }), config)).toThrow(
      '秋の年間環境',
    )
    expect(() => updateSeasonCondition(season(4, {}, { winter: undefined }), config)).toThrow(
      '冬の年間環境',
    )
  })
  it('不正な設定・増減・合算のあふれを拒否する', () => {
    const input = season(1)
    const invalid: Partial<BearConditionConfig>[] = [
      { maxPoints: 0 },
      { minPoints: NaN },
      { springBelow: 101 },
      { health: { ...config.health, declineBelow: 50 } },
      { base: { ...config.base, 春: Infinity } },
      { food: { ...config.food, 並: 0.5 } },
      { base: { ...config.base, 春: Number.MAX_SAFE_INTEGER } },
    ]
    for (const changes of invalid)
      expect(() => updateSeasonCondition(input, { ...config, ...changes })).toThrow(RangeError)
    const zoo = season(3, { location: { kind: '園', facilityId: 'A-zoo', enteredAt: 1 } })
    expect(() =>
      updateSeasonCondition(zoo, { ...config, zoo: { ...config.zoo, maxStep: -1 } }),
    ).toThrow(RangeError)
    const care = season(3, {
      location: { kind: '保護', facilityId: 'A-care', enteredAt: 4, returnForestId: 'F-origin' },
    })
    expect(() => updateSeasonCondition(care, config)).toThrow(RangeError)
  })
  it('未登録・未承認・単位違い・小数の点数を採用しない', () => {
    const { state } = season(2)
    for (const ref of ['P17.unknown', 'P17.forageBelow', 'P21.E05'] as const) {
      expect(() => applyConditionEffects(state, [{ op: 'addNutrition', ref }], config)).toThrow()
    }
    const disabled = { ...config, parameters: { ...config.parameters, useTrial: false } }
    expect(() => applyConditionEffects(state, effectsOf('E32', 'illness'), disabled)).toThrow()
    const fractional: BearConditionConfig = {
      ...config,
      parameters: {
        useTrial: true,
        entries: {
          'P18.healthLoss': { kind: '点数', unit: '点', status: '暫定', candidate: -1.5 },
        },
      },
    }
    expect(() => applyConditionEffects(state, effectsOf('E32', 'illness'), fractional)).toThrow(
      RangeError,
    )
  })
})
