import { describe, expect, it } from 'vitest'
import { createLifeRun, startSimulation } from './lifeSimulation'
import { advanceLifeSeason } from './season'
import type { LifeSimulation } from './season'

// 1季節に必要な抽選だけを順に指定し、過剰な消費と抽選漏れの両方を検出する。
function advance(simulation: LifeSimulation, ...draws: number[]) {
  const life = () => {
    const value = draws.shift()
    if (value === undefined) throw new Error('想定外の乱数消費')
    return value
  }
  const next = advanceLifeSeason({ ...simulation, life })
  expect(draws).toHaveLength(0)
  return next
}

function latest(simulation: LifeSimulation) {
  const season = simulation.record.seasons.at(-1)
  if (!season) throw new Error('今季の記録がありません')
  return season
}

// 4歳の春から開始。食料は並、堅果は凶作、通常の冬。春の栄養は37→45。
function spring() {
  const run = createLifeRun('42', { sex: 'メス', nearVillage: false, nutrition: 37 })
  const simulation = startSimulation(run)
  const { state, config } = simulation
  const adult: LifeSimulation = {
    ...simulation,
    state: { ...state, t: 17, mother: '通常の子別れ済み', settlement: '近くに定着' },
    config: { ...config, lottery: { ...config.lottery, enabledIds: ['E09', 'E14'] } },
  }
  return advance(adult, 0.5, 0.9, 0.5, 0.9)
}

function withInjury(simulation: LifeSimulation, health: number): LifeSimulation {
  const { state, config } = simulation
  return {
    ...simulation,
    state: { ...state, health },
    config: { ...config, lottery: { ...config.lottery, enabledIds: ['E32'] } },
  }
}

describe('季節をまたぐ繁殖と家族の経過', () => {
  it('夏の交尾後、秋の採食で着床条件を満たし、冬の更新後に出産して子別れまで進む', () => {
    const summer = advance(spring(), 0, 0, 0.9)
    expect(latest(summer).steps).toMatchObject([
      { action: '季節更新', after: { nutrition: 41 } },
      { eventId: 'E14', result: { key: 'mated' } },
      { action: '生存判定', before: { reproduction: { kind: '着床待ち' } } },
    ])

    const autumn = advance(summer, 0, 0, 0, 0.9)
    expect(latest(autumn).steps).toMatchObject([
      { action: '季節更新', after: { nutrition: 49 } },
      { eventId: 'E09', result: { key: 'alternative' }, after: { nutrition: 55 } },
      { eventId: 'E15', before: { nutrition: 55 }, after: { reproduction: { kind: '妊娠' } } },
      { action: '生存判定' },
    ])
    expect(autumn.state.health).toBe(80) // イベント後に季節の健康回復を重ねない

    const winter = advance(autumn, 0, 0.5, 0.9)
    expect(latest(winter).steps).toMatchObject([
      { eventId: 'E10' },
      { action: '季節更新', after: { nutrition: 35 } },
      { eventId: 'E16', before: { nutrition: 35 }, result: { details: { bornCount: 2 } } },
      { action: '生存判定' },
    ])

    const family = advance(winter, 0.5, 0.5, 0.5, 0, 0.9)
    expect(latest(family).steps).toMatchObject([
      { action: '環境更新' },
      { action: '家族の変化', reproductionResult: '一部喪失' },
      { action: '季節更新', before: { reproduction: { livingCount: 1 } } },
      { action: '生存判定' },
    ])
    let raising = family
    for (let t = 22; t <= 24; t++) raising = advance(raising, 0.5, 0.9)
    const nextSpring = advance(raising, 0.5, 0.5, 0.5, 0.5, 0.9)
    const separation = advance(nextSpring, 0, 0, 0.9)
    expect(latest(separation).steps).toMatchObject([
      { action: '家族の変化', reproductionResult: '子別れ' },
      { action: '季節更新', before: { reproduction: { kind: '平常' } } },
      { eventId: 'E14' },
      { action: '生存判定' },
    ])
    expect(latest(winter).finish.reproduction).toEqual({
      kind: '育児',
      bornAt: 20,
      bornCount: 2,
      livingCount: 2,
    })
  })

  it('同じ秋でも遠出を選ぶと栄養が着床条件に届かず、成立抽選をしない', () => {
    const summer = advance(spring(), 0, 0, 0.9)
    const autumn = advance(summer, 0, 0.5, 0.9)
    expect(latest(autumn).steps).toMatchObject([
      { action: '季節更新' },
      { eventId: 'E09', result: { key: 'explore' } },
      { action: '繁殖判定', reproductionResult: '着床不成立' },
      { action: '生存判定' },
    ])
    expect(autumn.state).toMatchObject({ nutrition: 49, reproduction: { kind: '平常' } })
  })
})

describe('最新の状態と履歴による生存判定', () => {
  it('秋のE32で健康が尽きたら着床処理と通常の死亡抽選を省く', () => {
    const summer = advance(spring(), 0, 0, 0.9)
    const autumn = advance(withInjury(summer, 24), 0, 0)
    expect(latest(autumn).steps).toMatchObject([
      { action: '季節更新' },
      { eventId: 'E32', result: { key: 'accident' }, after: { health: 0 } },
      { action: '生存判定' },
      { eventId: 'E19' },
    ])
    expect(autumn.record.ending).toMatchObject({ kind: '死亡', cause: '事故' })
  })

  it('E18は減点せず、冬の更新で栄養が尽きたら出産処理も通常抽選も行わない', () => {
    const summer = advance(spring(), 0, 0, 0.9)
    const autumn = advance(summer, 0, 0, 0, 0.9)
    const winter = advance({ ...autumn, state: { ...autumn.state, nutrition: 20 } })
    expect(latest(winter).steps).toMatchObject([
      { eventId: 'E10', order: 0 },
      { eventId: 'E18', parentOrder: 0, after: { nutrition: 20 } },
      { action: '季節更新', before: { nutrition: 20 }, after: { nutrition: 0 } },
      { action: '生存判定' },
      { eventId: 'E19' },
    ])
    expect(winter.record.ending).toMatchObject({ kind: '死亡', cause: '栄養枯渇' })
  })

  it('E32直後の健康29と30で死亡リスクが分かれ、前季の傷病は次の死因にしない', () => {
    // 乱数0.03は成獣の基礎1%では生存、健康不足の補正後6%では死亡。
    const adult = spring()
    const low = advance(withInjury(adult, 53), 0, 0.5, 0.03)
    expect(low.state.health).toBe(29)
    expect(low.record.ending).toMatchObject({ cause: '傷病' })
    const survived = advance(withInjury(adult, 54), 0, 0.5, 0.03)
    expect(survived.state.health).toBe(30)
    expect(latest(survived).survival).toBe('生存')

    const autumn = advance(survived, 0)
    expect(latest(autumn).optionalSlot).toBe('候補なし') // 前季のE32は重複制限の対象
    expect(autumn.record.ending).toMatchObject({ cause: '死因不詳' })
  })
})
