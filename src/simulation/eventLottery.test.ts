import { describe, expect, it, vi } from 'vitest'
import { trialEventParameters } from '../data/eventParameters'
import type { EventParameters } from '../data/eventParameters'
import { trialEvents, trialLottery } from '../data/events'
import { trialInitialConfig } from '../data/initialProfile'
import type { EventDefinition, EventRoute } from '../types/event'
import type { EventInput } from './eventConditions'
import { collectCandidates, drawOptionalEvent } from './eventLottery'
import type { LotteryConfig } from './eventLottery'
import { autumn, occurred } from './eventTestData'
import { createInitialProfile } from './initialProfile'
import { createRandomStreams } from './random'

const route = { key: 'test', mode: '任意', trigger: '任意枠', weight: 'P21.E05' } as const
const sample = {
  id: 'E05',
  name: 'テスト',
  summary: '条件照合用',
  category: '採食',
  status: 'MVP候補',
  scope: '共通',
  repeat: '再発可',
  routes: [route],
  resolution: { kind: '固定', key: 'done', effects: [] },
  findingIds: [],
  sourceIds: [],
} as const satisfies EventDefinition

const noDraw = () => {
  throw new Error('乱数を消費しました')
}

function settings(entries: EventParameters['entries']): EventParameters {
  return { useTrial: true, entries: { ...trialEventParameters.entries, ...entries } }
}
function weight(value: number) {
  return { kind: '重み', unit: '相対値', status: '確定', value } as const
}
function setup(event: EventDefinition = sample, parameters = trialEventParameters): LotteryConfig {
  return { events: [event], enabledIds: [event.id], parameters }
}
function decide(event: EventDefinition, input: Partial<EventInput> = {}) {
  return drawOptionalEvent(() => 0, { ...autumn, ...input }, setup(event))
}
function at(t: number): EventInput {
  return { ...autumn, state: { ...autumn.state, t } }
}
function inZoo(t: number): EventInput {
  return {
    ...autumn,
    activity: '対象外',
    state: { ...autumn.state, t, location: { kind: '園', facilityId: 'A-zoo', enteredAt: 10 } },
    facility: { kind: '園', id: 'A-zoo', regionId: 'R-zoo' },
  }
}

describe('任意枠', () => {
  const blocked: EventInput[] = [
    at(0),
    at(12),
    { ...autumn, activity: '冬眠' },
    { ...autumn, activity: undefined },
    {
      ...autumn,
      state: {
        ...autumn.state,
        location: { kind: '保護', facilityId: 'A-care', returnForestId: 'F-next', enteredAt: 9 },
      },
    },
    inZoo(10),
    { ...autumn, optionalSlotUsed: true },
    { ...autumn, status: '終了' },
    { ...autumn, state: { ...autumn.state, health: 0 } },
    { ...autumn, state: { ...autumn.state, nutrition: 0 } },
    { ...autumn, history: [{ t: 11, steps: [occurred('E32', 1, 'done', '任意枠')] }] },
  ]
  it.each(blocked)('任意枠がないときは抽選せず理由を返す %#', (input) => {
    expect(drawOptionalEvent(noDraw, input, trialLottery)).toMatchObject({
      optionalSlot: '対象外',
      candidates: [],
      reason: expect.any(String),
    })
  })
  it('冬の園でも入園翌季以降は抽選できる', () => {
    expect(drawOptionalEvent(() => 0.53, inZoo(12), trialLottery)).toMatchObject({
      optionalSlot: 'イベント選択',
      eventId: 'E28',
    })
    expect(drawOptionalEvent(() => 0.56, inZoo(12), trialLottery)).toMatchObject({
      optionalSlot: 'イベント選択',
      eventId: 'E32',
      routeKey: 'zooInjury',
    })
  })
  it('候補なし、静かな季節、イベント選択を区別する', () => {
    const empty = drawOptionalEvent(noDraw, autumn, { ...trialLottery, enabledIds: [] })
    expect(empty).toMatchObject({ optionalSlot: '候補なし', candidates: [] })
    const quiet = drawOptionalEvent(() => 0.99, autumn, trialLottery)
    expect(quiet.optionalSlot).toBe('静かな季節')
    expect(quiet).not.toHaveProperty('eventId')
    expect(quiet.candidates.at(-1)).toEqual({ kind: '静かな季節', baseWeight: 4, weight: 4 })
    expect(drawOptionalEvent(() => 0, autumn, trialLottery)).toMatchObject({
      optionalSlot: 'イベント選択',
      eventId: 'E09',
      routeKey: 'search',
    })
  })
})

describe('試作データ・重みと再現性', () => {
  it.each([
    [9, ['E05']],
    [10, ['E06', 'E07']],
    [11, ['E09']],
  ] as const)('事業区域ではt=%iの採食とE32に錯誤捕獲が加わる', (t, meals) => {
    expect(collectCandidates(at(t), trialLottery).candidates).toMatchObject([
      ...meals.map((eventId) => ({ eventId })),
      { eventId: 'E23' },
      { eventId: 'E32' },
      { kind: '静かな季節' },
    ])
  })
  it('E07は夏に活動する野生個体に重み3で加わり、他の季節や施設では候補外になる', () => {
    const summer = at(10)
    expect(drawOptionalEvent(() => 3 / 10.7, summer, trialLottery)).toMatchObject({
      eventId: 'E07',
      routeKey: 'fruit',
      candidates: expect.arrayContaining([
        { kind: 'イベント', eventId: 'E07', routeKey: 'fruit', baseWeight: 3, weight: 3 },
      ]),
    })
    const care: EventInput = {
      ...summer,
      activity: '対象外',
      state: {
        ...summer.state,
        location: { kind: '保護', facilityId: 'A-care', enteredAt: 9, returnForestId: 'F-next' },
      },
    }
    for (const input of [
      at(9),
      at(11),
      at(12),
      { ...summer, activity: '冬眠' as const },
      care,
      inZoo(14),
    ]) {
      expect(collectCandidates(input, trialLottery).candidates).not.toContainEqual(
        expect.objectContaining({ eventId: 'E07' }),
      )
    }
  })
  it('豊作ではE08、豊凶が不明ならE08とE09は両方除外する', () => {
    expect(
      drawOptionalEvent(
        () => 0,
        { ...autumn, annual: { ...autumn.annual!, mast: '豊' } },
        trialLottery,
      ),
    ).toMatchObject({ eventId: 'E08' })
    const result = drawOptionalEvent(() => 0, { ...autumn, annual: undefined }, trialLottery)
    expect(result).toMatchObject({ eventId: 'E23' })
    for (const eventId of ['E08', 'E09'])
      expect(result.excluded).toContainEqual(
        expect.objectContaining({ eventId, reason: '許可条件不明', missing: ['mast'] }),
      )
  })
  it('E番号を数値順に並べ、累積境界と一致したら次の候補に進む', () => {
    const e100 = { ...sample, id: 'E100', routes: [{ ...route, weight: 'P21.E100' }] } as const
    const config: LotteryConfig = {
      events: [e100, sample],
      enabledIds: ['E100', 'E05'],
      parameters: settings({ 'P21.E100': weight(3) }),
    }
    expect(drawOptionalEvent(() => 0, autumn, config)).toMatchObject({ eventId: 'E05' })
    expect(drawOptionalEvent(() => 6 / 13, autumn, config)).toMatchObject({ eventId: 'E100' })
    expect(drawOptionalEvent(() => 9 / 13, autumn, config).optionalSlot).toBe('静かな季節')
  })
  it('重み0を除き、正の候補が一つだけなら乱数を使わない', () => {
    const one = setup(sample, settings({ 'P20.quietWeight': weight(0) }))
    expect(drawOptionalEvent(noDraw, autumn, one)).toMatchObject({ eventId: 'E05' })
    const none = setup(sample, settings({ 'P21.E05': weight(0) }))
    expect(drawOptionalEvent(noDraw, autumn, none)).toMatchObject({
      optionalSlot: '候補なし',
      excluded: [{ reason: '重み0' }],
    })
  })
  it('複数のORが真でも各倍率は一度ずつ。補正不明と倍率0も区別する', () => {
    const event = {
      ...sample,
      id: 'E20',
      routes: [
        {
          ...route,
          weight: 'P22.E20',
          modifiers: [
            {
              when: [{ season: ['秋'], mast: ['凶'] }, { mast: ['凶'] }],
              factor: 'P22.poorMastFactor',
            },
            { when: [{ health: { gte: 60 } }], factor: 'P22.extra' },
          ],
        },
      ],
    } as const
    const config = (value: number) =>
      setup(
        event,
        settings({
          'P22.E20': weight(1),
          'P22.extra': { kind: '倍率', unit: '倍', status: '確定', value },
        }),
      )
    expect(collectCandidates(autumn, config(3)).candidates[0]).toMatchObject({
      baseWeight: 1,
      weight: 6,
    })
    expect(
      collectCandidates({ ...autumn, annual: { ...autumn.annual!, mast: '豊' } }, config(3))
        .candidates[0],
    ).toMatchObject({ weight: 3 })
    expect(drawOptionalEvent(noDraw, { ...autumn, annual: undefined }, config(3))).toMatchObject({
      optionalSlot: '候補なし',
      excluded: [{ reason: '補正条件不明', missing: ['mast'] }],
    })
    expect(drawOptionalEvent(noDraw, autumn, config(0)).optionalSlot).toBe('候補なし')
    for (const factor of [NaN, Infinity, -1, Number.MAX_VALUE])
      expect(() => drawOptionalEvent(noDraw, autumn, config(factor))).toThrow(RangeError)
  })
  it('出生後の人生用乱数を1回だけ消費し、定義順や演出の消費に影響されない', () => {
    function simulate(reverse: boolean) {
      const streams = createRandomStreams('42')
      const { profile, state, forest } = createInitialProfile(streams.life, trialInitialConfig)
      if (reverse) streams.presentation()
      const input = { ...autumn, profile, state: { ...state, t: 1 }, forest, annual: undefined }
      const config = { ...trialLottery, events: reverse ? [...trialEvents].reverse() : trialEvents }
      const life = vi.fn(streams.life)
      const before = structuredClone({ input, config })
      const planned = collectCandidates(input, config)
      const selected = drawOptionalEvent(life, input, config)
      expect(life).toHaveBeenCalledTimes(1)
      expect(selected.candidates).toEqual(planned.candidates)
      expect({ input, config }).toStrictEqual(before)
      return { selected, next: life() }
    }
    const result = simulate(false)
    expect(simulate(true)).toStrictEqual(result)
    const reference = createRandomStreams('42')
    createInitialProfile(reference.life, trialInitialConfig)
    reference.life()
    expect(result.next).toBe(reference.life())
  })
})

describe('発生経路と採用範囲', () => {
  const otherRoutes = [
    { key: 'birth', mode: '必須', trigger: '初期生成完了' },
    { key: 'later', mode: '後続', trigger: 'P26出産成立' },
    { key: 'end', mode: '終了', trigger: 'P30人為死決定' },
  ] as const satisfies readonly EventRoute[]
  it('必須・後続・終了は抽選しない。複数の任意経路のうち条件に合う方だけを選ぶ', () => {
    expect(decide({ ...sample, routes: otherRoutes }).optionalSlot).toBe('候補なし')
    const result = decide({
      ...sample,
      routes: [
        ...otherRoutes,
        { ...route, when: [{ season: ['冬'] }] },
        { ...route, key: 'second', when: [{ season: ['夏'] }, { season: ['秋'] }] },
      ] as const,
    })
    expect(result).toMatchObject({ eventId: 'E05', routeKey: 'second' })
  })
  it('unlessに一つでも成立がある場合と、除外条件が不明な場合を区別する', () => {
    const event = {
      ...sample,
      routes: [{ ...route, unless: [{ sex: ['オス'] }, { mast: ['凶'] }] }],
    } as const
    expect(decide(event).excluded[0].reason).toBe('除外条件成立')
    expect(decide(event, { annual: undefined }).excluded[0]).toMatchObject({
      reason: '除外条件不明',
      missing: ['mast'],
    })
    expect(decide(event, { annual: { ...autumn.annual!, mast: '並' } }).optionalSlot).toBe(
      'イベント選択',
    )
  })
  it('出生した森を使わず、現在地の地域と適用期間の両端を照合する', () => {
    const event = { ...sample, scope: ['R-next'], window: { startT: 10, endT: 13 } } as const
    expect(decide(event, at(9)).excluded[0].reason).toBe('適用期間外')
    expect(decide(event, at(10)).optionalSlot).toBe('イベント選択')
    expect(decide(event, at(13)).excluded[0].reason).toBe('適用期間外')
    expect(decide({ ...event, window: undefined }).excluded[0].reason).toContain('適用期間不明')
    expect(decide(event, { forest: undefined }).excluded[0].reason).toContain('地域不明')
    expect(
      decide(event, { forest: { ...autumn.forest!, regionId: 'R-common' } }).excluded[0].reason,
    ).toBe('対象地域外')
    expect(decide({ ...event, scope: ['R-zoo'] }, inZoo(12)).optionalSlot).toBe('イベント選択')
  })
  it('明示しても廃止・地域拡張・未実装の専用処理は有効にしない', () => {
    expect(decide({ ...sample, status: '廃止' }).optionalSlot).toBe('候補なし')
    expect(decide({ ...sample, status: '地域拡張' }).optionalSlot).toBe('候補なし')
    expect(
      decide({ ...sample, resolution: { kind: '専用', handler: 'visit' } }).excluded[0].reason,
    ).toBe('専用処理未実装')
  })
})

describe('履歴による制限', () => {
  const earlier = (t: number) => [{ t, steps: [occurred('E05')] }]
  it('生涯一度と再発可を区別し、今季の必須記録と直前の同じIDを除く', () => {
    expect(
      decide({ ...sample, repeat: '生涯一度' }, { history: earlier(2) }).excluded[0].reason,
    ).toContain('生涯一度')
    expect(decide(sample, { history: earlier(9) }).optionalSlot).toBe('イベント選択')
    expect(decide(sample, { history: earlier(10) }).excluded[0].reason).toContain('直近')
    expect(decide(sample, { history: earlier(11) }).excluded[0].reason).toContain('今季')
    expect(decide(sample, { history: undefined }).excluded[0].reason).toContain('履歴不明')
    const input = {
      ...autumn,
      history: [{ t: 11, steps: [occurred('E05', 3)] }, ...earlier(15), ...earlier(9)],
    }
    const before = structuredClone(input)
    expect(decide(sample, input).optionalSlot).toBe('イベント選択')
    const two = settings({
      'P20.excludeSeasons': { kind: '数量', unit: '季節', status: '確定', value: 2 },
    })
    expect(drawOptionalEvent(noDraw, input, setup(sample, two)).optionalSlot).toBe('候補なし')
    expect(input).toStrictEqual(before)
  })
  it('年度ごとの制限は冬をまたぎ、春に解除される', () => {
    const event = { ...sample, repeat: '年度ごと' } as const
    expect(decide(event, { ...inZoo(12), history: earlier(9) }).excluded[0].reason).toContain(
      '同じ環境年度',
    )
    expect(decide(event, { ...inZoo(13), history: earlier(9) }).optionalSlot).toBe('イベント選択')
  })
  it('復帰後は初回を許可。再発や契機ごとは必要な情報が来るまで保留する', () => {
    const event = { ...sample, repeat: '復帰後' } as const
    expect(decide(event).optionalSlot).toBe('イベント選択')
    expect(decide(event, { history: earlier(3) }).excluded[0].reason).toContain('不明')
    expect(
      decide(event, { history: earlier(3), repeatEligibility: { E05: false } }).optionalSlot,
    ).toBe('候補なし')
    expect(
      decide(event, { history: earlier(3), repeatEligibility: { E05: true } }).optionalSlot,
    ).toBe('イベント選択')
    expect(decide({ ...sample, repeat: '契機ごと' }).optionalSlot).toBe('候補なし')
    expect(
      decide({ ...sample, repeat: '契機ごと' }, { repeatEligibility: { E05: true } }).optionalSlot,
    ).toBe('イベント選択')
  })
  it('同じ排他グループに属する別IDだけが制限に関係する', () => {
    const event = { ...sample, exclusiveGroup: 'settlement' }
    const other = { ...event, id: 'E06', routes: [{ ...route, weight: 'P21.E06' }] } as const
    const config = { ...setup(event), events: [event, other] }
    const input = { ...autumn, history: [{ t: 1, steps: [occurred('E06')] }] }
    expect(drawOptionalEvent(noDraw, input, config).excluded[0].reason).toContain('排他')
    expect(
      drawOptionalEvent(() => 0, input, { ...config, events: [sample, other] }).optionalSlot,
    ).toBe('イベント選択')
  })
})

describe('定義・設定ミスでは乱数を進めずエラーにする', () => {
  const badDefinitions: unknown[] = [
    { id: 'E5' },
    { id: 'E00' },
    { id: 'E-01' },
    { id: 'E005' },
    { scope: [] },
    { scope: ['F-origin'] },
    { window: { startT: -1, endT: 4 } },
    { window: { startT: 1.5, endT: 4 } },
    { window: { startT: 3, endT: 3 } },
    { routes: [] },
    { routes: [route, route] },
    { routes: [{ ...route, mode: '誤字' }] },
    { routes: [{ ...route, when: null }] },
    { routes: [{ ...route, unless: null }] },
    { routes: [{ ...route, modifiers: null }] },
    { routes: [route, { ...route, key: 'second' }] },
    { routes: [{ ...route, weight: 'P28.captureChance' }] },
    { routes: [{ ...route, weight: 'P21.E06' }] },
    { routes: [{ ...route, when: [] }] },
    { routes: [{ ...route, unless: [{}] }] },
    { routes: [{ ...route, modifiers: [] }] },
  ]
  it.each(badDefinitions)('壊れたイベント定義を検出 %#', (changes) => {
    const life = vi.fn(() => 0)
    const event = { ...sample, ...(changes as object) }
    expect(() => drawOptionalEvent(life, autumn, setup(event))).toThrow()
    expect(life).not.toHaveBeenCalled()
  })
  it('同じIDの経路は有効なものが1つのときだけ残す。重み0でも競合定義は見逃さない', () => {
    const event = { ...sample, routes: [route, { ...route, key: 'another' }] } as const
    const zero = setup(event, settings({ 'P21.E05': weight(0) }))
    expect(() => collectCandidates(autumn, zero)).toThrow('複数の任意経路')
  })

  it('イベントIDや有効化リストの重複・未登録を拒否する', () => {
    const base = setup()
    expect(() => collectCandidates(autumn, { ...base, events: [sample, sample] })).toThrow('ID重複')
    expect(() => collectCandidates(autumn, { ...base, enabledIds: ['E05', 'E05'] })).toThrow('重複')
    expect(() => collectCandidates(autumn, { ...base, enabledIds: ['E06'] })).toThrow('未登録')
  })
  it.each([-1, NaN, Infinity])('重み %s を拒否する', (value) => {
    const config = setup(sample, settings({ 'P21.E05': weight(value) }))
    expect(() => drawOptionalEvent(noDraw, autumn, config)).toThrow(RangeError)
  })
  it('合計のオーバーフローを共通抽選で検出する', () => {
    const huge = weight(Number.MAX_VALUE)
    expect(() =>
      drawOptionalEvent(
        noDraw,
        autumn,
        setup(sample, settings({ 'P21.E05': huge, 'P20.quietWeight': huge })),
      ),
    ).toThrow('合計')
  })
  it('未設定・未確定・不適切な単位・試作の許可なしを拒否する', () => {
    const blocked = { ...sample, routes: [{ ...route, when: [{ season: ['春'] }] }] } as const
    const options: EventParameters[] = [
      settings({ 'P21.E05': undefined }),
      settings({ 'P21.E05': { kind: '重み', unit: '相対値', status: '未確定' } }),
      settings({ 'P21.E05': { kind: '確率', unit: '0〜1', status: '確定', value: 0.1 } }),
      settings({
        'P20.excludeSeasons': { kind: '数量', unit: '季節', status: '確定', value: 1.5 },
      }),
      { ...trialEventParameters, useTrial: false },
    ]
    for (const parameters of options)
      expect(() => collectCandidates(autumn, setup(blocked, parameters))).toThrow()
  })
})
