import { describe, expect, it, vi } from 'vitest'
import { trialInitialConfig as config } from '../data/initialProfile'
import type { InitialProfileConfig } from '../data/initialProfile'
import type { RunSpec } from '../types/run'
import { createInitialProfile, INITIAL_RULES_VERSION, startLife } from './initialProfile'
import { createRandomStreams, RANDOM_VERSION } from './random'

const run: RunSpec = {
  seed: '42',
  versions: {
    rules: INITIAL_RULES_VERSION,
    parameters: config.parameterVersion,
    regions: config.birthplace.version,
    random: RANDOM_VERSION,
    events: '未使用',
    stories: '未使用',
    sceneSelection: '未使用',
    findings: '未使用',
    sources: '未使用',
    cases: '未使用',
  },
}

describe('誕生の冬', () => {
  it('シード42で出生した森と現在地を結び、前年度の環境や冬の減算を加えない', () => {
    const { profile, state, forest, random } = startLife(run, config)
    expect(profile).toStrictEqual({ sex: 'オス', litterSize: 1, birthForestId: 'F-origin' })
    expect(forest).toStrictEqual({
      id: profile.birthForestId,
      kind: '森',
      regionId: 'R-common',
      nearVillage: true,
      trappingArea: false,
    })
    expect(config.birthplace.region).toMatchObject({
      id: forest.regionId,
      name: '日本の森',
      kind: '架空',
    })
    // t=0 と母の同行から0歳・冬・新生児期・授乳中を読み取る。
    expect(state).toStrictEqual({
      t: 0,
      nutrition: 60,
      health: 80,
      location: { kind: '野生', forestId: forest.id },
      mother: '同行中',
      settlement: '未判定',
      reproduction: { kind: '平常' },
    })
    // Issue #17 の固定列の人生用5番目と演出用1番目。
    expect(random.life() * 2 ** 32).toBe(908029994)
    expect(random.presentation() * 2 ** 32).toBe(128505748)
  })

  it('別の代表シードではメス、同腹3頭となり、きょうだいは2頭と分かる', () => {
    const { profile } = startLife({ ...run, seed: '4294967295' }, config)
    expect(profile.sex).toBe('メス')
    expect(profile.litterSize).toBe(3)
    expect(profile.litterSize - 1).toBe(2)
  })

  it('同じ開始条件から同じ結果と次の乱数を再現し、入力を変更しない', () => {
    const input: RunSpec = { ...run, overrides: { litterSize: 2, nearVillage: false } }
    const before = structuredClone({ input, config })
    const first = startLife(input, config)
    expect({ input, config }).toStrictEqual(before)
    const replay = startLife(before.input, before.config)
    expect(replay.profile).toEqual(first.profile)
    expect(replay.state).toEqual(first.state)
    expect(replay.forest).toEqual(first.forest)
    expect(replay.random.life()).toBe(first.random.life())
  })

  it('演出用の消費回数が変わっても出生結果は変わらない', () => {
    const a = createRandomStreams(run.seed)
    const b = createRandomStreams(run.seed)
    for (let i = 0; i < 20; i++) b.presentation()
    expect(createInitialProfile(a.life, config)).toEqual(createInitialProfile(b.life, config))
  })

  it('栄養・健康・森IDの指定だけなら抽選位置は変わらない', () => {
    const overrides = {
      nutrition: 0,
      health: 100,
      birthForestId: 'F-origin',
    } satisfies RunSpec['overrides']
    const original = startLife(run, config)
    const changed = startLife({ ...run, overrides }, config)
    expect(changed.state).toMatchObject({ nutrition: 0, health: 100 })
    expect(changed.profile).toEqual(original.profile)
    expect(changed.forest).toEqual(original.forest)
    expect(changed.random.life()).toBe(original.random.life())
  })
})

describe('設定と乱数の消費順', () => {
  it('性別、主人公の同腹数、里との距離、事業区域の順に独立に抽選する', () => {
    const life = vi
      .fn<() => number>()
      .mockReturnValueOnce(0.75)
      .mockReturnValueOnce(0.29)
      .mockReturnValueOnce(0.1)
      .mockReturnValueOnce(0.85)
    const { profile, forest } = createInitialProfile(life, config)
    expect(profile).toMatchObject({ sex: 'メス', litterSize: 2 })
    expect(forest).toMatchObject({ nearVillage: true, trappingArea: false })
    expect(life).toHaveBeenCalledTimes(4)
  })

  it.each([
    [0, 1],
    [45 / 160, 2],
    [145 / 160, 3],
  ])('P05 の主人公用の重みで乱数 %s は同腹 %s 頭', (value, expected) => {
    const life = vi.fn(() => value)
    const { profile } = createInitialProfile(life, config, {
      sex: 'オス',
      nearVillage: false,
      trappingArea: true,
    })
    expect(profile.litterSize).toBe(expected)
    expect(life).toHaveBeenCalledTimes(1)
  })

  it('指定した項目だけ飛ばし、残りは次の乱数から順に使う', () => {
    const life = vi.fn(() => 0.1).mockReturnValueOnce(0.95)
    const { profile, forest } = createInitialProfile(life, config, {
      sex: 'メス',
      nearVillage: false,
    })
    expect(profile).toMatchObject({ sex: 'メス', litterSize: 3 })
    expect(forest).toMatchObject({ nearVillage: false, trappingArea: true })
    expect(life).toHaveBeenCalledTimes(2)
  })

  it('登録済みの森を指定でき、0点とfalseを含む全指定なら抽選しない', () => {
    const life = vi.fn(() => 0)
    const birthplace = {
      ...config.birthplace,
      forests: [
        ...config.birthplace.forests,
        { id: 'F-test', regionId: config.birthplace.region.id },
      ],
    } satisfies InitialProfileConfig['birthplace']
    const { profile, state, forest } = createInitialProfile(
      life,
      { ...config, birthplace },
      {
        sex: 'メス',
        litterSize: 3,
        birthForestId: 'F-test',
        nutrition: 0,
        health: 0,
        nearVillage: false,
        trappingArea: false,
      },
    )
    expect(profile).toEqual({ sex: 'メス', litterSize: 3, birthForestId: 'F-test' })
    expect(state).toMatchObject({
      nutrition: 0,
      health: 0,
      location: { kind: '野生', forestId: 'F-test' },
    })
    expect(forest).toMatchObject({ id: 'F-test', nearVillage: false, trappingArea: false })
    expect(life).not.toHaveBeenCalled()
  })

  it('設定の重み、初期点数、確率を変えられ、固定なら乱数を使わない', () => {
    const life = vi.fn(() => 0)
    const result = createInitialProfile(life, {
      ...config,
      sexWeights: [{ key: 'メス', weight: 1 }],
      litterWeights: [
        { key: '1', weight: 0 },
        { key: '2', weight: 1 },
      ],
      nutrition: 50,
      health: 90,
      nearVillageChance: 0,
      trappingAreaChance: 1,
    })
    expect(result.profile).toMatchObject({ sex: 'メス', litterSize: 2 })
    expect(result.state).toMatchObject({ nutrition: 50, health: 90 })
    expect(result.forest).toMatchObject({ nearVillage: false, trappingArea: true })
    expect(life).not.toHaveBeenCalled()
  })
})

describe('不正な開始条件は乱数を消費する前に拒否する', () => {
  const invalidSettings: [string, Partial<InitialProfileConfig>][] = [
    ['性別候補なし', { sexWeights: [] }],
    ['負の重み', { sexWeights: [{ key: 'メス', weight: -1 }] }],
    ['重みの合計0', { litterWeights: [{ key: '2', weight: 0 }] }],
    ['無限の重み', { litterWeights: [{ key: '1', weight: Infinity }] }],
    ['同腹0頭', { litterWeights: [{ key: '0', weight: 1 }] }],
    [
      '同腹数の重複',
      {
        litterWeights: [
          { key: '1', weight: 1 },
          { key: '1', weight: 2 },
        ],
      },
    ],
    ['確率が負', { nearVillageChance: -0.1 }],
    ['確率が1超', { trappingAreaChance: 1.1 }],
    ['確率がNaN', { trappingAreaChance: NaN }],
    ['栄養が範囲外', { nutrition: -1 }],
    ['健康が小数', { health: 1.5 }],
    ['点数の上下限が逆', { minPoints: 100, maxPoints: 0 }],
    ['既定の森が未登録', { birthplace: { ...config.birthplace, defaultForestId: 'F-missing' } }],
    [
      '地域の不一致',
      { birthplace: { ...config.birthplace, forests: [{ id: 'F-origin', regionId: 'R-other' }] } },
    ],
    [
      '森IDの重複',
      {
        birthplace: {
          ...config.birthplace,
          forests: [...config.birthplace.forests, ...config.birthplace.forests],
        },
      },
    ],
  ]
  it.each(invalidSettings)('%s', (_, changes) => {
    const life = vi.fn(() => 0)
    expect(() => createInitialProfile(life, { ...config, ...changes })).toThrow()
    expect(life).not.toHaveBeenCalled()
  })

  it('健康の指定があっても設定側の初期健康が抜けていれば拒否する', () => {
    const life = vi.fn(() => 0)
    const incomplete = { ...config, health: undefined }
    // @ts-expect-error 外部から不完全な設定が渡された場合も検証する
    expect(() => createInitialProfile(life, incomplete, { health: 80 })).toThrow()
    expect(life).not.toHaveBeenCalled()
  })

  it('試作用設定を省略しても自動で補わない', () => {
    // @ts-expect-error 設定は必ず呼び出し元で選ぶ
    expect(() => startLife(run)).toThrow(/設定/)
  })

  const invalidOverrides: NonNullable<RunSpec['overrides']>[] = [
    { litterSize: 0 },
    { litterSize: 1.5 },
    { litterSize: 4 },
    { health: 101 },
    { nutrition: -1 },
    { health: NaN },
    { nutrition: 0.1 },
    { birthForestId: 'F-missing' },
  ]
  it.each(invalidOverrides)('不正な指定 %j', (overrides) => {
    const life = vi.fn(() => 0)
    expect(() => createInitialProfile(life, config, overrides)).toThrow()
    expect(life).not.toHaveBeenCalled()
  })

  it('重み0の候補や固定確率に反する指定は受け付けない', () => {
    const life = vi.fn(() => 0)
    const fixedConfig: InitialProfileConfig = {
      ...config,
      nearVillageChance: 1,
      trappingAreaChance: 0,
      sexWeights: [
        { key: 'オス', weight: 1 },
        { key: 'メス', weight: 0 },
      ],
    }
    expect(() => createInitialProfile(life, fixedConfig, { sex: 'メス' })).toThrow()
    expect(() => createInitialProfile(life, fixedConfig, { nearVillage: false })).toThrow()
    expect(() => createInitialProfile(life, fixedConfig, { trappingArea: true })).toThrow()
    expect(life).not.toHaveBeenCalled()
  })

  it.each(['rules', 'parameters', 'regions', 'random'])(
    '使用する版 %s の不一致を拒否する',
    (key) => {
      const versions = { ...run.versions, [key]: 'other' }
      expect(() => startLife({ ...run, versions }, config)).toThrow(/版/)
    },
  )
})
