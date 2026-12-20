import { describe, expect, it, vi } from 'vitest'
import { trialLifeConfig } from '../data/lifeSimulation'
import type { SeasonRecord } from '../types/record'
import type { RunSpec } from '../types/run'
import { createLifeRun, simulateLife, startSimulation } from './lifeSimulation'
import { advanceLifeSeason } from './season'
import type { LifeSimulation } from './season'

// 任意枠を空にし、並の年度・通常の冬・生存を選ぶ。環境や定着の抽選処理は通す。
const quietConfig = {
  ...trialLifeConfig,
  eventVersion: 'no-optional-test',
  lottery: { ...trialLifeConfig.lottery, enabledIds: [] },
}

function beforeSeason(t: number, overrides: RunSpec['overrides'] = {}): LifeSimulation {
  const run = createLifeRun('42', overrides, quietConfig)
  let sim: LifeSimulation = { ...startSimulation(run, quietConfig), life: () => 0.5 }
  for (let i = 0; i < t; i++) sim = advanceLifeSeason(sim)
  expect(sim.state.t).toBe(t)
  return sim
}

function events(season: SeasonRecord) {
  return season.steps.filter((step) => step.kind === 'イベント')
}

describe('誕生から季節ごとの記録まで', () => {
  it('最初の冬は初期値のまま誕生・家族・授乳を記録し、抽選は生存判定だけ', () => {
    const initial = beforeSeason(0, { sex: 'メス', litterSize: 3 })
    const life = vi.fn(() => 0)
    const sim = advanceLifeSeason({ ...initial, life })
    const [winter] = sim.record.seasons
    expect(winter.steps.map((s) => (s.kind === 'イベント' ? s.eventId : s.action))).toEqual([
      'E01',
      'E02',
      'E03',
      '生存判定',
      'E19',
    ])
    expect(events(winter)[1].result).toEqual({
      key: 'introduced',
      details: { litterSize: 3, siblings: 2 },
    })
    expect(winter.start).toEqual(winter.finish)
    expect(winter.start).not.toHaveProperty('t')
    expect(winter.start.annual).toBeUndefined()
    expect(winter.optionalSlot).toBe('対象外')
    expect(sim.record.ending).toEqual({
      kind: '死亡',
      cause: '死因不詳',
      recordKey: { t: 0, order: 4 },
    })
    expect(sim.state.t).toBe(0)
    expect(initial.record.seasons).toHaveLength(0)
    expect(life).toHaveBeenCalledTimes(1)
    expect(advanceLifeSeason(sim)).toBe(sim)
    expect(life).toHaveBeenCalledTimes(1)
  })

  it('初期点が0なら生存の抽選もせずに終了する', () => {
    const life = vi.fn()
    const sim = advanceLifeSeason({ ...beforeSeason(0, { nutrition: 0 }), life })
    expect(sim.record.ending?.cause).toBe('栄養枯渇')
    expect(life).not.toHaveBeenCalled()
  })

  it('誕生時に人為死を指定しても誕生記録を失わず、E30で終了する', () => {
    const life = vi.fn()
    const sim = advanceLifeSeason({ ...beforeSeason(0), life }, true)
    expect(events(sim.record.seasons[0]).map((s) => s.eventId)).toEqual([
      'E01',
      'E02',
      'E03',
      'E30',
    ])
    expect(life).not.toHaveBeenCalled()
  })

  it('同行中だけ出穴と授乳を記録し、夏に子別れする。無イベントの季節も残す', () => {
    const {
      record: { seasons },
    } = beforeSeason(7)
    expect(seasons.slice(1).map((s) => events(s).map((e) => e.eventId))).toEqual([
      ['E04', 'E03'],
      [],
      [],
      ['E10'],
      ['E04'],
      ['E11'],
    ])
    expect(seasons[2].optionalSlot).toBe('候補なし')
    expect(seasons[4].optionalSlot).toBe('対象外')
    expect(seasons[6].start.mother).toBe('同行中')
    expect(seasons[6].finish.mother).toBe('通常の子別れ済み')
    expect(seasons.slice(0, 5).map((s) => s.finish.nutrition)).toEqual([60, 64, 60, 80, 60])
    for (const season of seasons.slice(1, 5)) {
      expect(season.finish.annual).toEqual(seasons[1].finish.annual)
      expect(season.finish.attractants).toEqual(seasons[1].finish.attractants)
    }
    expect(seasons[5].finish.annual?.springT).toBe(5)
  })

  it('母を失った後は同行の節目を作らず、独立後も喪失歴を残す', () => {
    let sim = beforeSeason(1)
    sim = { ...sim, state: { ...sim.state, mother: '死亡確認による喪失' } }
    for (let i = 1; i <= 6; i++) sim = advanceLifeSeason(sim)
    const ids = sim.record.seasons
      .slice(1)
      .flatMap(events)
      .map((event) => event.eventId)
    expect(ids).toEqual(['E10'])
    expect(sim.state.mother).toBe('死亡確認による喪失')
  })

  it.each([
    ['オス', 'E12', 2],
    ['メス', 'E13', 1],
  ] as const)(
    '%sの定着は最初の該当春だけ。出生先と定着先を区別してから環境を更新する',
    (sex, eventId, count) => {
      const { record } = beforeSeason(18, { sex })
      const settled = record.seasons
        .flatMap(events)
        .filter((s) => ['E12', 'E13'].includes(s.eventId))
      expect(settled.map((s) => s.eventId)).toEqual([eventId])
      expect(record.forests).toHaveLength(count)
      expect(record.profile.birthForestId).toBe(record.forests[0].id)
      const spring = record.seasons[13]
      expect(spring.steps[0]).toBe(settled[0])
      expect(spring.steps[1]).toMatchObject({ action: '環境更新' })
      expect(spring.finish.attractants?.forestId).toBe(record.forests[count - 1].id)
    },
  )

  it('E18はE10の直後に更新前の点数を記録する。冬の消費は1回のみ', () => {
    const sim = beforeSeason(4)
    const next = advanceLifeSeason({ ...sim, state: { ...sim.state, nutrition: 48 } })
    const winter = next.record.seasons[4]
    expect(winter.steps[1]).toMatchObject({
      eventId: 'E18',
      parentOrder: 0,
      before: { nutrition: 48 },
      after: { nutrition: 48 },
    })
    expect(winter.finish.nutrition).toBe(28)
  })

  it('候補があっても静かな季節ならイベントを追加しない', () => {
    const sim = beforeSeason(1)
    const next = advanceLifeSeason({ ...sim, config: trialLifeConfig, life: () => 0.999 })
    const spring = next.record.seasons[1]
    expect(spring.optionalSlot).toBe('静かな季節')
    expect(events(spring).every((s) => s.before.phase !== '任意枠')).toBe(true)
  })
})

describe('移動と終了', () => {
  const moveNext = { kind: '園', facilityId: 'A-zoo' } as const

  it('保護中も復帰先の年度を保ち、夏の復帰時には引き直さない', () => {
    const sim = beforeSeason(5)
    const forest = sim.record.forests[0]
    const location = {
      kind: '保護',
      facilityId: 'A-care',
      enteredAt: 4,
      returnForestId: forest.id,
    } as const
    const config = {
      ...sim.config,
      facilities: [{ id: 'A-care', kind: '保護先', regionId: 'R-care' }] as const,
    }
    const spring = advanceLifeSeason({ ...sim, config, state: { ...sim.state, location } })
    const held = spring.record.seasons[5]
    expect(held.finish.annual).toMatchObject({ springT: 5, regionId: forest.regionId })
    expect(held.finish.attractants?.forestId).toBe(forest.id)
    expect(events(held)).toHaveLength(0)
    const life = vi.fn(() => 0.5)
    const summer = advanceLifeSeason({
      ...spring,
      life,
      state: {
        ...spring.state,
        moveNext: { kind: '野生', forestId: forest.id },
      },
    })
    expect(summer.record.seasons[6].finish.annual).toEqual(held.finish.annual)
    expect(summer.state.location).toEqual({ kind: '野生', forestId: forest.id })
    expect(life).toHaveBeenCalledTimes(1)
  })

  it('前季の予約は状態更新の前に反映し、その後は持ち越さない', () => {
    const sim = beforeSeason(2)
    const location = {
      kind: '保護',
      facilityId: 'A-care',
      enteredAt: 1,
      returnForestId: sim.record.forests[0].id,
    } as const
    const next = advanceLifeSeason({ ...sim, state: { ...sim.state, location, moveNext } })
    const summer = next.record.seasons[2]
    expect(summer.steps[0]).toMatchObject({ action: '移動', before: { moveNext } })
    expect(summer.finish.location).toEqual({ ...moveNext, enteredAt: 2 })
    expect(summer.finish.moveNext).toBeUndefined()
    expect(summer.finish.nutrition).toBe(69)
    expect(summer.optionalSlot).toBe('対象外')
  })

  it('確定人為死なら予約を破棄してE30だけを記録し、育児中の子の将来を決めない', () => {
    const sim = beforeSeason(21, { sex: 'メス' })
    const life = vi.fn()
    const reproduction = { kind: '育児', bornAt: 20, bornCount: 2, livingCount: 2 } as const
    const next = advanceLifeSeason(
      { ...sim, life, state: { ...sim.state, moveNext, reproduction, health: 0 } },
      true,
    )
    expect(next.record.ending).toMatchObject({ kind: '死亡', cause: '人為死' })
    expect(events(next.record.seasons[21])).toMatchObject([
      { eventId: 'E30', result: { details: { cause: '人為死', cubs: 'その後は不明' } } },
    ])
    expect(next.state.moveNext).toBeUndefined()
    expect(advanceLifeSeason(next)).toBe(next)
    expect(life).not.toHaveBeenCalled()
  })

  it('満40歳の冬は未登録の移動先も参照せずE19だけで打ち切る', () => {
    const sim = beforeSeason(160)
    const life = vi.fn()
    const next = advanceLifeSeason({ ...sim, life, state: { ...sim.state, moveNext } })
    expect(next.record.status).toBe('終了')
    expect(next.record.ending).toEqual({ kind: '安全上限', recordKey: { t: 160, order: 0 } })
    const limit = next.record.seasons[160]
    expect(limit.survival).toBe('上限で判定なし')
    expect(limit.steps).toMatchObject([{ eventId: 'E19', result: { key: 'limit' } }])
    expect(next.state).toEqual(sim.state)
    expect(advanceLifeSeason(next, true)).toBe(next)
    expect(life).not.toHaveBeenCalled()
  })
})

describe('開始時に一生を生成し、版と記録から再現する', () => {
  it('シードと指定条件を保存して再生すると全履歴が一致する', () => {
    const run = createLifeRun('3', { sex: 'メス', nearVillage: false })
    const first = simulateLife(run)
    const saved = JSON.parse(JSON.stringify(first.run))
    expect(simulateLife(saved)).toEqual(first)
    const other = simulateLife({ ...run, seed: '4' })
    expect(other.seasons).not.toEqual(first.seasons)
  })

  it.each(['rules', 'parameters', 'regions', 'events', 'random'] as const)(
    '%sの版違いを拒否する',
    (key) => {
      const run = createLifeRun('1')
      expect(() =>
        startSimulation({ ...run, versions: { ...run.versions, [key]: 'old' } }),
      ).toThrow(key)
    },
  )

  it('調整した上限を使い、初期版と一生分の版を両方照合する', () => {
    const config = {
      ...quietConfig,
      parameterVersion: 'short-test',
      survival: { ...quietConfig.survival, safetyLimitT: 1 },
    }
    const run = createLifeRun('3', undefined, config)
    expect(simulateLife(run, config).ending).toEqual({
      kind: '安全上限',
      recordKey: { t: 1, order: 0 },
    })
    expect(() => simulateLife(run, quietConfig)).toThrow('parameters')
    expect(() =>
      simulateLife(run, { ...config, initial: { ...config.initial, parameterVersion: 'other' } }),
    ).toThrow('parameters')
  })

  it('100頭で、時系列・季節更新・任意枠・終了記録の一意性と範囲を検査する', () => {
    for (let i = 0; i < 100; i++) {
      const { seasons, ending } = simulateLife(createLifeRun(String(i)))
      const { t, order } = ending.recordKey
      expect(t).toBeLessThanOrEqual(trialLifeConfig.survival.safetyLimitT)
      expect(seasons).toHaveLength(t + 1)
      const last = seasons[t].steps[order]
      expect(last).toBe(seasons[t].steps.at(-1))
      expect(last).toMatchObject({ eventId: ending.cause === '人為死' ? 'E30' : 'E19' })
      expect(
        seasons.flatMap(events).filter((s) => ['E19', 'E30'].includes(s.eventId)),
      ).toHaveLength(1)
      expect(
        seasons.every((season, index) => {
          const { steps, finish, survival } = season
          const updates = steps.filter((s) => s.kind === '内部処理' && s.action === '季節更新')
          const optional = steps.filter((s) => s.before.phase === '任意枠')
          return (
            season.t === index &&
            steps.every((step, k) => step.order === k) &&
            (index === t || survival === '生存') &&
            updates.length === (index === 0 || survival === '上限で判定なし' ? 0 : 1) &&
            optional.length === (season.optionalSlot === 'イベント選択' ? 1 : 0) &&
            [finish.nutrition, finish.health].every(
              (x) => Number.isInteger(x) && x >= 0 && x <= 100,
            )
          )
        }),
        `seed=${i}`,
      ).toBe(true)
    }
  })
})
