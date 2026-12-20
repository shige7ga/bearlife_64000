import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { trialLifeConfig } from '../data/lifeSimulation'
import { getBirthProfile } from '../gameSession'
import { PlayingScreen } from '../pages/PlayingScreen'
import { ReviewScreen } from '../pages/ReviewScreen'
import { createLifeReview } from '../presentation/lifeReview'
import { prepareReading } from '../presentation/presentation'
import type { FinishedLife } from '../presentation/presentation'
import type { EventId } from '../types/common'
import type { EventOccurrence } from '../types/record'
import { collectCandidates } from './eventLottery'
import { autumn, occurred } from './eventTestData'
import { createLifeRun, startSimulation, simulateLife } from './lifeSimulation'
import { advanceLifeSeason, type LifeSimulation } from './season'
import { findCareFacility } from './wildlifeCare'

function events(sim: LifeSimulation) {
  return sim.record.seasons
    .at(-1)!
    .steps.filter((step): step is EventOccurrence => step.kind === 'イベント')
}

function using(sim: LifeSimulation, ...enabledIds: EventId[]) {
  return { ...sim, config: { ...sim.config, lottery: { ...sim.config.lottery, enabledIds } } }
}

// 乱数が足りなければ失敗し、不要な判定が増えた場合も検出する。
function advance(sim: LifeSimulation, ...values: number[]) {
  const next = advanceLifeSeason({
    ...sim,
    life: () => {
      const value = values.shift()
      if (value === undefined) throw new Error('余分な抽選')
      return value
    },
  })
  expect(values).toEqual([])
  return next
}

function beforeSpring(t = 17, health = 80) {
  const config = {
    ...trialLifeConfig,
    environment: { ...trialLifeConfig.environment, attractantChance: 1 },
  }
  const sim = startSimulation(
    createLifeRun('42', { sex: 'オス', nearVillage: true, trappingArea: true }, config),
    config,
  )
  const born = advanceLifeSeason({ ...sim, life: () => 0.9 })
  return using({
    ...born,
    state: {
      ...born.state,
      t,
      health,
      nutrition: 52,
      mother: t < config.growth.independenceT ? '同行中' : '通常の子別れ済み',
      settlement: '近くに定着',
    },
  })
}

function summer(health = 80) {
  return advance(beforeSpring(17, health), 0.5, 0.5, 0.9, 0.9)
}

const nearby = {
  ...autumn,
  forest: { ...autumn.forest!, nearVillage: true },
  attractants: { ...autumn.attractants!, hasAttractant: true },
}

describe('人との接点と捕獲', () => {
  it('管理捕獲は出没の直後だけに抽選し、外れたら捕獲せず加点だけ残す', () => {
    const next = advance(using(summer(), 'E20'), 0, 0.2, 0.9)
    expect(events(next).map((step) => step.eventId)).toEqual(['E20'])
    const [visit] = events(next)
    expect(visit.before.nutrition).toBeLessThan(70)
    expect(visit.after.nutrition - visit.before.nutrition).toBe(4)
  })

  it('出没、管理捕獲、放獣を親子順に記録し、再出没は後の季節だけ可能', () => {
    const released = advance(using(summer(), 'E20'), 0, 0.19, 0.65, 0.9)
    expect(events(released)).toMatchObject([
      { eventId: 'E20' },
      {
        eventId: 'E22',
        parentOrder: events(released)[0].order,
        after: { location: { kind: '捕獲中', reason: '管理目的' } },
      },
      {
        eventId: 'E24',
        parentOrder: events(released)[1].order,
        after: { location: { kind: '野生' } },
      },
    ])
    const next = advance(using(released, 'E20', 'E25'), 0, 0.19, 0.1, 0.9)
    expect(events(next)).toMatchObject([
      { eventId: 'E25' },
      { eventId: 'E22', result: { details: { recapture: true } } },
      { eventId: 'E24' },
    ])
    expect(events(next)[0].after.nutrition).toBe(events(next)[0].before.nutrition)
  })

  it('錯誤捕獲は出没歴なしで成立し、放獣だけではE25の対象にならない', () => {
    const released = advance(using(summer(), 'E23'), 0, 0, 0.9)
    expect(events(released)).toMatchObject([
      { eventId: 'E23', result: { details: { reason: '錯誤捕獲', recapture: false } } },
      { eventId: 'E24' },
    ])
    const next = advance(using(released, 'E20', 'E25'), 0, 0.9, 0.9)
    expect(events(next).map((step) => step.eventId)).toEqual(['E20'])
  })

  it('里と誘引物、単独、事業区域を条件にし、凶作の秋に出没の重みを補正する', () => {
    const config = { ...trialLifeConfig.lottery, enabledIds: ['E20', 'E23', 'E25'] as const }
    const candidates = (input = nearby) => collectCandidates(input, config).candidates
    expect(candidates()).toContainEqual(expect.objectContaining({ eventId: 'E20', weight: 2 }))
    expect(
      candidates({
        ...nearby,
        forest: { ...nearby.forest, trappingArea: false, nearVillage: false },
      }),
    ).not.toContainEqual(expect.objectContaining({ kind: 'イベント' }))
    expect(candidates({ ...nearby, state: { ...nearby.state, mother: '同行中' } })).toEqual([])
    const history = [{ t: 10, steps: [occurred('E20', 0), occurred('E24', 2)] }]
    expect(
      candidates({ ...nearby, state: { ...nearby.state, t: 10 }, history }),
    ).not.toContainEqual(expect.objectContaining({ eventId: 'E25' }))
  })

  it('誘引物を片付けた後は当年度にE20・E25を選ばず、翌春の環境更新で復活し得る', () => {
    const spring = advance(using(beforeSpring(), 'E31'), 0.5, 0.5, 0.9, 0, 0.9)
    expect(events(spring).map((step) => step.eventId)).toEqual(['E31'])
    expect(spring.record.seasons.at(-1)?.finish.attractants?.hasAttractant).toBe(false)
    const next = advance(using(spring, 'E20', 'E25'), 0.9)
    expect(events(next)).toEqual([])
    const sameYear = {
      ...nearby,
      attractants: { ...nearby.attractants, hasAttractant: false },
      history: [{ t: 10, steps: [occurred('E20', 0), occurred('E24', 2)] }],
    }
    expect(
      collectCandidates(sameYear, { ...trialLifeConfig.lottery, enabledIds: ['E20', 'E25'] })
        .candidates,
    ).toEqual([])
    const fall = advance(using(next), 0.9)
    const winter = advance(fall, 0.9)
    const following = advance(winter, 0.5, 0.5, 0.9, 0.9)
    expect(following.record.seasons.at(-1)?.finish.attractants).toMatchObject({
      springT: 21,
      hasAttractant: true,
    })
  })

  it('人為死が確定したらP32の抽選に進まず、終了と原因を一度記録する', () => {
    const dead = advance(using(summer(), 'E23'), 0, 0.9)
    expect(events(dead)).toMatchObject([
      { eventId: 'E23' },
      {
        eventId: 'E30',
        parentOrder: events(dead)[0].order,
        before: { location: { kind: '捕獲中' } },
        result: { details: { cause: '人為死', reason: '錯誤捕獲' } },
      },
    ])
    expect(dead.record.ending).toMatchObject({ kind: '死亡', cause: '人為死' })
    expect(dead.record.seasons.at(-1)?.steps.some((step) => step.before.phase === '生存判定')).toBe(
      false,
    )
    expect(advanceLifeSeason(dead)).toBe(dead)
  })
})

describe('保護と治療', () => {
  it('保護できる捕獲個体でだけP30の保護が成立し、同季に治療を加算しない', () => {
    const held = advance(using(summer(33), 'E23'), 0, 0.65, 0.9)
    expect(events(held)).toMatchObject([
      { eventId: 'E23' },
      { eventId: 'E26', routeKey: 'afterCapture' },
    ])
    expect(held.state.location).toMatchObject({
      kind: '保護',
      returnForestId: held.record.profile.birthForestId,
    })
    const care = events(held)[1]
    expect(care.after.health).toBe(care.before.health)
    expect(care.after.nutrition).toBe(care.before.nutrition)
    expect(held.state.moveNext).toBeUndefined()
    const treatment = advance(using(held, 'E23', 'E26'), 0.9)
    expect(events(treatment)).toEqual([])
    expect(treatment.state.health).toBe(held.state.health + 10)
    expect(treatment.state.nutrition).toBe(held.state.nutrition + 8)
    const winter = advance(treatment, 0.9)
    expect(winter.state.moveNext).toBeUndefined()
    const recovered = advance(winter, 0.5, 0.5, 0.9, 0.9, 0)
    expect(recovered.record.seasons.at(-1)?.finish.annual?.springT).toBe(21)
    expect(recovered.state.moveNext).toMatchObject({
      kind: '野生',
      forestId: held.record.profile.birthForestId,
    })
    const returned = advance(using(recovered), 0.9)
    expect(returned.record.seasons.at(-1)?.steps[0]).toMatchObject({
      action: '移動',
      before: { location: { kind: '保護' } },
      after: { location: { kind: '野生' } },
    })
    expect(events(returned)).toEqual([])
    expect(returned.state.moveNext).toBeUndefined()
    expect(returned.record.seasons.at(-1)?.finish.annual).toEqual(
      recovered.record.seasons.at(-1)?.finish.annual,
    )
    const ended = advanceLifeSeason({ ...returned, life: () => 0 }, true).record
    if (ended.status !== '終了') throw new Error('終了記録が必要です')
    expect(createLifeReview(ended, () => 0)).toMatchObject({
      captures: 1,
      managementCaptures: 0,
      incidentalCaptures: 1,
      careAdmissions: 1,
      careReturns: 1,
      releases: 0,
    })
  })

  it('母の喪失後に孤児を直接保護し、年齢が足りない間は回復しても復帰を予約しない', () => {
    const orphan = advance(using(beforeSpring(1), 'E17', 'E26'), 0.5, 0.5, 0.9, 0, 0.9)
    expect(events(orphan)).toMatchObject([
      { eventId: 'E04' },
      { eventId: 'E03' },
      { eventId: 'E17' },
    ])
    const care = advance(orphan, 0, 0.9)
    expect(events(care)).toMatchObject([{ eventId: 'E26', routeKey: 'direct' }])
    const autumnCare = advance(care, 0.9)
    expect(events(autumnCare)).toEqual([])
    expect(autumnCare.state.moveNext).toBeUndefined()
  })

  it('点数枯渇なら捕獲や直接保護を始めず、死亡後の移動予約も作らない', () => {
    const sim = summer()
    const dead = advance(using({ ...sim, state: { ...sim.state, health: 0 } }, 'E20', 'E23', 'E26'))
    expect(events(dead).map((step) => step.eventId)).toEqual(['E19'])
    expect(dead.state.moveNext).toBeUndefined()
    expect(
      findCareFacility(
        { ...nearby, history: [], state: { ...nearby.state, health: 59 } },
        [],
        trialLifeConfig.lottery.parameters,
      ),
    ).toBeUndefined()
  })

  it('同じシードと版では経路を含む人生記録を再現できる', () => {
    const run = createLifeRun('42')
    expect(simulateLife(run)).toEqual(simulateLife(run))
  })
})

describe('保護から動物園へ', () => {
  function admitted(health = 49) {
    // 夏に錯誤捕獲されて保護される。復帰判定は次の秋まで待つ。
    return advance(using(summer(health), 'E23'), 0, 0.65, 0.9)
  }

  function readyForEntry() {
    const reserved = advance(admitted(), 0.9, 0.9)
    return using(reserved, ...trialLifeConfig.lottery.enabledIds)
  }

  function withLimit(sim: LifeSimulation, safetyLimitT: number) {
    return {
      ...sim,
      config: { ...sim.config, survival: { ...sim.config.survival, safetyLimitT } },
    }
  }

  function finished(sim: LifeSimulation): FinishedLife {
    if (sim.record.status !== '終了') throw new Error('終了記録が必要です')
    return sim.record
  }

  it('回復して生存した季節に、重み9対1で復帰か入園の片方を予約する', () => {
    const care = admitted()
    expect(care.state.moveNext).toBeUndefined()
    expect(advance(admitted(33), 0.9).state.moveNext).toBeUndefined()
    const dead = advance(care, 0)
    expect(dead.record.status).toBe('終了')
    expect(dead.state.moveNext).toBeUndefined()

    const wild = advance(care, 0.9, 0.899)
    const zoo = advance(care, 0.9, 0.9)
    expect(wild.state.moveNext).toEqual({ kind: '野生', forestId: care.record.forests[0].id })
    expect(zoo.state.moveNext).toEqual({ kind: '園', facilityId: 'A-zoo' })
    for (const sim of [wild, zoo]) {
      expect(events(sim)).toEqual([])
      expect(sim.record.seasons.at(-1)?.finish.location.kind).toBe('保護')
      expect(sim.record.seasons.at(-1)?.steps.at(-2)).toMatchObject({ action: '生存判定' })
      expect(sim.record.seasons.at(-1)?.steps.at(-1)).toMatchObject({ action: '移動予約' })
    }
  })

  it('移動予約は保護から実行し、入園初季はP19と必須E27だけを適用する', () => {
    const reserved = readyForEntry()
    const unrelated = {
      ...reserved,
      state: {
        ...reserved.state,
        location: { kind: '野生', forestId: reserved.record.forests[0].id } as const,
      },
    }
    expect(() => advanceLifeSeason(unrelated)).toThrow('移動予約は保護中')
    // この冬の乱数は生存判定の1回だけ。E27や名前のためには使わない。
    const entered = advance(reserved, 0.9)
    expect(events(entered)).toMatchObject([
      { eventId: 'E27', routeKey: 'arrival', before: { phase: '節目' } },
    ])
    expect(entered.state).toMatchObject({
      location: { kind: '園', enteredAt: 20 },
      nutrition: reserved.state.nutrition + 5,
      health: reserved.state.health + 3,
    })
    expect(entered.state.moveNext).toBeUndefined()
    expect(entered.record.seasons.at(-1)).toMatchObject({ optionalSlot: '対象外' })
    expect(entered.record.seasons.at(-1)?.finish.annual).toBeUndefined()
  })

  it('園の任意枠はE27・E28・E32のみ。E28は丸2季節の後に一度だけ起きる', () => {
    const entered = advance(readyForEntry(), 0.9)
    const input = (sim: LifeSimulation) => ({
      ...sim,
      profile: sim.record.profile,
      growth: sim.config.growth,
      status: sim.record.status,
      activity: '対象外' as const,
      history: sim.record.seasons,
      order: 0,
      optionalSlotUsed: false,
    })
    const candidates = (sim: LifeSimulation) =>
      collectCandidates(input(sim), sim.config.lottery).candidates.flatMap((row) =>
        row.kind === 'イベント' ? [row.eventId] : [],
      )
    expect(candidates(entered)).toEqual(['E32']) // E27は直近の重複制限中
    const spring = advance(entered, 0.99, 0.9)
    expect(
      spring.record.seasons
        .at(-1)
        ?.steps.some((step) => step.kind === '内部処理' && step.action === '環境更新'),
    ).toBe(false)
    expect(candidates(spring)).toEqual(['E27', 'E28', 'E32'])
    const routine = advance(spring, 0, 0.9)
    expect(events(routine)).toMatchObject([{ eventId: 'E27', routeKey: 'daily' }])
    const popular = advance(spring, 0.53, 0.9)
    expect(events(popular)).toMatchObject([{ eventId: 'E28', routeKey: 'known' }])
    expect(popular.state).toEqual(routine.state)

    const injured = advance(popular, 0.55, 0, 0.9)
    expect(events(injured)).toMatchObject([{ eventId: 'E32', routeKey: 'zooInjury' }])
    expect(injured.state.health).toBe(popular.state.health + 3 - 24)
    expect(candidates(injured)).not.toContain('E28')
    expect(injured.state.moveNext).toBeUndefined()
    expect(injured.state.location).toEqual(entered.state.location)
  })

  it('未実行の入園予約や安全上限だけの季節は、園で過ごした期間に含めない', () => {
    const reserved = readyForEntry()
    const blocked = advance(withLimit(reserved, 20))
    expect(events(blocked)).toMatchObject([{ eventId: 'E19', result: { key: 'limit' } }])
    expect(blocked.state.moveNext).toBeUndefined()
    expect(prepareReading(finished(blocked)).review).toMatchObject({
      zooEnteredAt: undefined,
      zooSeasons: 0,
    })
    expect(prepareReading(finished(blocked)).zooName).toBeUndefined()

    const entered = advance(reserved, 0.9)
    const limited = advance(withLimit(entered, 21))
    expect(limited.record.ending).toMatchObject({ kind: '安全上限', recordKey: { t: 21 } })
    expect(prepareReading(finished(limited)).review).toMatchObject({
      zooEnteredAt: 20,
      zooSeasons: 1,
    })
  })

  it('園での死亡はE19を使い、名前と人気の記録は表示枠から省かれても再現する', () => {
    function play() {
      const entered = advance(readyForEntry(), 0.9)
      const spring = advance(entered, 0.99, 0.9)
      const popular = advance(spring, 0.53, 0.9)
      return advance(popular, 0.55, 0, 0)
    }
    const dead = play()
    expect(dead.record.ending).toMatchObject({ kind: '死亡', cause: '事故' })
    expect(events(dead)).toMatchObject([
      { eventId: 'E32', routeKey: 'zooInjury' },
      { eventId: 'E19', after: { location: { kind: '園' } } },
    ])
    expect(dead.state.moveNext).toBeUndefined()
    const life = finished(dead)
    const reading = prepareReading(life, 2)
    expect(reading.scenes.map((scene) => scene.season.t)).toEqual([0, 23])
    expect(reading.review).toMatchObject({
      careAdmissions: 1,
      careReturns: 0,
      zooEnteredAt: 20,
      zooSeasons: 4,
      becamePopular: true,
    })
    expect(reading.zooName).toBeDefined()
    expect(prepareReading(life).zooName).toEqual(reading.zooName)
    expect(finished(play())).toEqual(life)
    expect(prepareReading(finished(play()), 2)).toEqual(reading)
    expect(reading.scenes[1].entries.at(-1)?.line?.speaker).toBe('語り手')

    const full = prepareReading(life)
    const session = {
      screen: 'playing' as const,
      record: life,
      birth: getBirthProfile(life),
      reading: full,
    }
    const noop = () => {}
    const scene = (index: number) =>
      renderToStaticMarkup(
        createElement(PlayingScreen, {
          session,
          index,
          onMove: noop,
          onReview: noop,
          onProfile: noop,
        }),
      )
    expect(scene(0)).not.toContain(`飼育名「${full.zooName}」`)
    const arrival = scene(full.scenes.findIndex(({ season }) => season.t === 20))
    expect(arrival).toContain('こもれびの丘動物園')
    expect(arrival).toContain(`飼育名「${full.zooName}」（創作）`)
    expect(arrival).toContain('大宮公園小動物園')
    expect(scene(full.scenes.length - 1)).toContain('動物園で生涯を終えました')
    const review = renderToStaticMarkup(
      createElement(ReviewScreen, {
        session,
        failed: false,
        onReplay: noop,
        onBack: noop,
        onTitle: noop,
      }),
    )
    expect(review).toContain(`飼育名「${full.zooName}」（創作）`)
    expect(review).toContain('5歳の冬に入園')
    expect(review).toMatch(/園で(?:<!-- -->)?4(?:<!-- -->)?季節/)
    expect(review).toContain('来園者の人気者になりました（創作）')
  })
})
