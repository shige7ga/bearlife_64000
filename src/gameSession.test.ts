import { afterEach, describe, expect, it, vi } from 'vitest'
import { trialLifeConfig } from './data/lifeSimulation'
import { getBirthProfile, startGame } from './gameSession'
import * as simulation from './simulation/lifeSimulation'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('新しい人生の開始', () => {
  it('開始ごとに一度だけ生成し、記録を何度読んでも再抽選しない', () => {
    const getRandomValues = vi.fn((values: Uint32Array) => {
      values[0] = 3
      return values
    })
    vi.stubGlobal('crypto', { getRandomValues })
    const simulate = vi.spyOn(simulation, 'simulateLife')

    const game = startGame()
    expect(game.screen).toBe('birth')
    expect(game.record.run).toEqual(simulation.createLifeRun('3'))
    expect(game.birth).toEqual(getBirthProfile(game.record))
    expect(getRandomValues).toHaveBeenCalledTimes(1)
    expect(simulate).toHaveBeenCalledTimes(1)

    const replay = startGame()
    expect(replay.birth).toEqual(game.birth)
    expect(replay.record).toEqual(game.record)
  })

  it('改めて開始すると新しいシードとその個体のプロフィールに切り替わる', () => {
    let seed = 2
    vi.stubGlobal('crypto', {
      getRandomValues(values: Uint32Array) {
        values[0] = seed++
        return values
      },
    })
    const first = startGame()
    const next = startGame()
    expect(first.record.run.seed).toBe('2')
    expect(next.record.run.seed).toBe('3')
    expect(next.record).not.toBe(first.record)
    const expected = simulation.simulateLife(simulation.createLifeRun('3'))
    expect(next.birth).toEqual(getBirthProfile(expected))
  })

  it('生成失敗を呼び出し元に伝え、再試行できる', () => {
    const getRandomValues = vi.fn((values: Uint32Array) => values.fill(0))
    getRandomValues.mockImplementationOnce(() => {
      throw new Error('シード生成失敗')
    })
    vi.stubGlobal('crypto', { getRandomValues })
    expect(startGame).toThrow('シード生成失敗')
    expect(startGame().record.run.seed).toBe('0')
  })
})

describe('誕生時のプロフィール', () => {
  it.each([1, 2, 3])(
    '同腹数%d頭から自分を除いた頭数と、誕生時の情報だけを取り出す',
    (litterSize) => {
      const run = simulation.createLifeRun('3', {
        sex: 'メス',
        litterSize,
        nutrition: 51,
        health: 74,
      })
      const record = simulation.simulateLife(run)

      expect(getBirthProfile(record)).toEqual({
        sex: 'メス',
        region: trialLifeConfig.initial.birthplace.region.name,
        age: 0,
        season: '冬',
        siblings: litterSize - 1,
        mother: '同行中',
        nutrition: 51,
        health: 74,
        maxPoints: trialLifeConfig.initial.maxPoints,
      })
    },
  )

  it('誕生した冬に終了しても、出生地域名と状態値は設定とその記録に従う', () => {
    const { initial } = trialLifeConfig
    const birthplace = {
      ...initial.birthplace,
      version: 'test-region',
      region: { ...initial.birthplace.region, name: 'テストの森' },
    }
    const config = { ...trialLifeConfig, initial: { ...initial, birthplace } }
    const run = simulation.createLifeRun('1', { sex: 'オス', nutrition: 0 }, config)
    const record = simulation.simulateLife(run, config)
    expect(record.seasons).toHaveLength(1)
    expect(getBirthProfile(record, config)).toMatchObject({
      sex: 'オス',
      region: 'テストの森',
      nutrition: 0,
    })
  })

  it('記録が不完全な場合に、固定の初期値や地名で補わない', () => {
    const record = simulation.simulateLife(simulation.createLifeRun('1'))
    expect(() => getBirthProfile({ ...record, seasons: [] })).toThrow('誕生')
    expect(() => getBirthProfile({ ...record, forests: [] })).toThrow('出生地域')
  })
})
