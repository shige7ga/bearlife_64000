import { describe, expect, it, vi } from 'vitest'
import { trialBearConditionConfig as condition } from '../data/bearCondition'
import type { EventParameters } from '../data/eventParameters'
import { trialLottery as lottery } from '../data/events'
import type { EventResolution } from '../types/event'
import { drawOptionalEvent } from './eventLottery'
import type { LotteryConfig } from './eventLottery'
import { resolveOptionalEvent } from './eventResolution'
import { autumn } from './eventTestData'
import type { ReproductionInput } from './reproduction'

const input: ReproductionInput = { ...autumn, history: [] }
const noDraw = () => {
  throw new Error('余分な抽選')
}

function withSearchSetting(setting: EventParameters['entries']['P17.search']): LotteryConfig {
  const entries = { ...lottery.parameters.entries, 'P17.search': setting }
  return { ...lottery, parameters: { useTrial: true, entries } }
}

function withResolution(resolution: EventResolution): LotteryConfig {
  const search = lottery.events.find((event) => event.id === 'E09')
  if (search?.status !== 'MVP候補') throw new Error('E09の定義が必要です')
  return { ...lottery, enabledIds: ['E09'], events: [{ ...search, resolution }] }
}

describe('任意枠の結果と記録', () => {
  it.each([
    [9, 'E05'],
    [10, 'E06'],
    [11, 'E08'],
  ] as const)('t=%i の固定結果を追加抽選なしで1回だけ反映する', (t, eventId) => {
    const season: ReproductionInput = {
      ...input,
      state: { ...input.state, t },
      annual: { regionId: 'R-next', springT: 9, food: '少', mast: '並', winter: '通常' },
    }
    const selection = drawOptionalEvent(() => 0, season, lottery)
    const next = resolveOptionalEvent(noDraw, season, selection, lottery, condition)
    expect(next.state.nutrition).toBe(54)
    expect(next.optionalSlotUsed).toBe(true)
    expect(next.order).toBe(season.order + 1)
    expect(next.history[0].steps).toMatchObject([
      {
        eventId,
        result: { key: 'eat' },
        order: season.order,
        before: { phase: '任意枠', nutrition: 50 },
        after: { phase: '任意枠', nutrition: 54 },
      },
    ])
    expect(resolveOptionalEvent(noDraw, next, selection, lottery, condition)).toBe(next)
    expect(season.state.nutrition).toBe(50)
    expect(season.history).toEqual([])
  })

  it.each([
    [69, 73],
    [70, 70],
  ])('E07の採食は栄養%dから%dになり、結果の追加抽選はしない', (nutrition, expected) => {
    const summer = { ...input, state: { ...input.state, t: 10, nutrition } }
    const selection = drawOptionalEvent(() => 3 / 10.7, summer, lottery)
    const next = resolveOptionalEvent(noDraw, summer, selection, lottery, condition)
    expect(next.history[0].steps).toMatchObject([
      {
        eventId: 'E07',
        routeKey: 'fruit',
        result: { key: 'eat' },
        before: { nutrition },
        after: { nutrition: expected, health: 60 },
      },
    ])
  })

  it.each([
    [0, 0.499, 'E09', 'alternative', 56, 60],
    [0, 0.5, 'E09', 'explore', 50, 60],
    [0.6, 0.499, 'E32', 'accident', 50, 36],
    [0.6, 0.5, 'E32', 'illness', 50, 36],
  ] as const)(
    'イベント抽選 %f・結果抽選 %f で%sの%sだけを適用する',
    (draw, value, eventId, key, nutrition, health) => {
      const selection = drawOptionalEvent(() => draw, input, lottery)
      const life = vi.fn(() => value)
      const next = resolveOptionalEvent(life, input, selection, lottery, condition)
      expect(life).toHaveBeenCalledTimes(1)
      expect(next.state).toMatchObject({ nutrition, health })
      expect(next.history[0].steps).toMatchObject([
        { eventId, result: { key }, after: { nutrition, health } },
      ])
    },
  )

  it('E14の判定と履歴追加は専用処理に一度だけ任せる', () => {
    const summer = { ...input, state: { ...input.state, t: 18 } }
    const selection = drawOptionalEvent(() => 0.4, summer, lottery)
    const life = vi.fn(() => 0)
    const next = resolveOptionalEvent(life, summer, selection, lottery, condition)
    expect(life).toHaveBeenCalledTimes(1)
    expect(next.state.reproduction).toEqual({ kind: '着床待ち', matedAt: 18 })
    expect(next.history[0].steps).toMatchObject([{ eventId: 'E14', result: { key: 'mated' } }])
  })

  it('静かな季節・候補なしも枠を使い、履歴を増やさない', () => {
    const quiet = drawOptionalEvent(() => 0.99, input, lottery)
    const none = drawOptionalEvent(noDraw, input, { ...lottery, enabledIds: [] })
    for (const selection of [quiet, none]) {
      expect(resolveOptionalEvent(noDraw, input, selection, lottery, condition)).toEqual({
        ...input,
        optionalSlotUsed: true,
      })
    }
  })

  it('終了時や枯渇時には選択済みの結果も処理しない', () => {
    const selection = drawOptionalEvent(() => 0, input, lottery)
    const ended = { ...input, status: '終了' } as const
    const depleted = { ...input, state: { ...input.state, health: 0 } }
    for (const stopped of [ended, depleted]) {
      expect(resolveOptionalEvent(noDraw, stopped, selection, lottery, condition)).toBe(stopped)
    }
  })
})

describe('効果の順番と設定の検証', () => {
  it('点数・母子関係・誘引物を定義順に反映し、枯渇後の効果は適用しない', () => {
    const season: ReproductionInput = {
      ...input,
      state: { ...input.state, health: 24 },
      forest: {
        id: 'F-next',
        regionId: 'R-next',
        kind: '森',
        nearVillage: true,
        trappingArea: false,
      },
    }
    const config = withResolution({
      kind: '固定',
      key: 'sample',
      effects: [
        { op: 'setMother', value: '死亡確認による喪失' },
        { op: 'setAttractant', value: true },
        { op: 'addHealth', ref: 'P18.healthLoss' },
        { op: 'setAttractant', value: false },
        { op: 'addNutrition', ref: 'P17.alternativeGain' },
      ],
    })
    const selection = drawOptionalEvent(() => 0, season, config)
    const next = resolveOptionalEvent(noDraw, season, selection, config, condition)
    expect(next.state).toMatchObject({ health: 0, nutrition: 50, mother: '死亡確認による喪失' })
    expect(next.history[0].steps[0]).toMatchObject({
      before: { health: 24, attractants: { hasAttractant: false } },
      after: { health: 0, attractants: { hasAttractant: true } },
    })
    expect(season.attractants?.hasAttractant).toBe(false)
  })

  it('別の森・別年度の誘引物は上書きしない', () => {
    const config = withResolution({
      kind: '固定',
      key: 'sample',
      effects: [{ op: 'setAttractant', value: false }],
    })
    const selection = drawOptionalEvent(() => 0, input, config)
    for (const attractants of [
      { forestId: 'F-origin', springT: 9, hasAttractant: true },
      { forestId: 'F-next', springT: 5, hasAttractant: true },
    ] as const) {
      const season = { ...input, attractants }
      expect(() => resolveOptionalEvent(noDraw, season, selection, config, condition)).toThrow(
        '誘引物',
      )
    }
  })

  it('正の重みが一つだけなら選択でも乱数を使わない', () => {
    const config = withSearchSetting({
      kind: '順序付き選択肢',
      unit: '相対値',
      status: '確定',
      value: [
        { key: 'alternative', weight: 0 },
        { key: 'explore', weight: 1 },
      ],
    })
    const selection = drawOptionalEvent(() => 0, input, config)
    const next = resolveOptionalEvent(noDraw, input, selection, config, condition)
    expect(next.history[0].steps[0]).toMatchObject({ result: { key: 'explore' } })
  })

  it('設定の欠落・未確定・順序違い・全候補の重み0を既定の結果で補わない', () => {
    const choice = { kind: '順序付き選択肢', unit: '相対値' } as const
    const alternative = { key: 'alternative', weight: 0 }
    const explore = { key: 'explore', weight: 0 }
    const configs = [
      withSearchSetting(undefined),
      withSearchSetting({ ...choice, status: '未確定' }),
      withSearchSetting({
        ...choice,
        status: '暫定',
        candidate: [{ ...explore, weight: 1 }, alternative],
      }),
      withSearchSetting({ ...choice, status: '暫定', candidate: [alternative, explore] }),
    ]
    for (const config of configs) {
      const selection = drawOptionalEvent(() => 0, input, config)
      expect(() => resolveOptionalEvent(noDraw, input, selection, config, condition)).toThrow(
        'P17.search',
      )
    }
  })
})
