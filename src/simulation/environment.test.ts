import { describe, expect, it, vi } from 'vitest'
import { trialBearConditionConfig } from '../data/bearCondition'
import { trialEnvironmentConfig as config } from '../data/environment'
import { trialGrowthConfig as growth } from '../data/growth'
import { trialInitialConfig as initial } from '../data/initialProfile'
import type { BearState } from '../types/bear'
import { updateSeasonCondition } from './bearCondition'
import { settleForest, updateEnvironment } from './environment'
import { createInitialProfile } from './initialProfile'

const birth = createInitialProfile(() => 0, initial, { sex: 'オス', nearVillage: true })

function season(t: number, changes: Partial<BearState> = {}) {
  const state: BearState = { ...birth.state, t, ...changes }
  return { ...birth, growth, state }
}

describe('春から翌冬までの自然環境', () => {
  it('誕生時は前年度を作らず、春に食料・堅果・冬・誘引物の順に決める', () => {
    const life = vi
      .fn<() => number>()
      .mockReturnValueOnce(0.19)
      .mockReturnValueOnce(0.8)
      .mockReturnValueOnce(0.2)
      .mockReturnValueOnce(0.49)
    expect(updateEnvironment(life, season(0), config)).toEqual({})
    expect(life).not.toHaveBeenCalled()
    const first = updateEnvironment(life, season(1), config)
    expect(first).toEqual({
      annual: { regionId: 'R-common', springT: 1, food: '多', mast: '凶', winter: '通常' },
      attractants: { forestId: 'F-origin', springT: 1, hasAttractant: true },
    })
    expect(life).toHaveBeenCalledTimes(4)
  })

  it('春の再参照から翌冬まで除去後の誘引物を維持し、次の春だけ更新する', () => {
    const first = updateEnvironment(() => 0, season(1), config)
    const cleared = {
      annual: first.annual,
      attractants: { forestId: birth.forest.id, springT: 1, hasAttractant: false },
    }
    const life = vi.fn(() => 0.2)
    for (const t of [1, 2, 3, 4]) {
      expect(updateEnvironment(life, { ...season(t), ...cleared }, config)).toEqual(cleared)
    }
    expect(life).not.toHaveBeenCalled()
    expect(updateEnvironment(life, { ...season(5), ...cleared }, config)).toMatchObject({
      annual: { springT: 5, food: '並', mast: '並', winter: '通常' },
      attractants: { springT: 5, hasAttractant: true },
    })
    expect(life).toHaveBeenCalledTimes(4)
    expect(first.attractants?.hasAttractant).toBe(true)
  })

  it('里から遠い現在の森では誘引物を抽選しない', () => {
    const life = vi.fn(() => 0)
    const next = updateEnvironment(
      life,
      {
        ...season(13, { location: { kind: '野生', forestId: 'F-current' } }),
        forest: { ...birth.forest, id: 'F-current', regionId: 'R-current', nearVillage: false },
      },
      config,
    )
    expect(next.annual?.regionId).toBe('R-current')
    expect(next.attractants).toEqual({ forestId: 'F-current', springT: 13, hasAttractant: false })
    expect(life).toHaveBeenCalledTimes(3)
  })

  it('保護中も復帰する森の年度を更新して野生に戻った季節に使う', () => {
    const location = {
      kind: '保護',
      facilityId: 'A-care',
      enteredAt: 4,
      returnForestId: birth.forest.id,
    } as const
    const care = updateEnvironment(() => 0.5, season(5, { location }), config)
    expect(care.attractants?.hasAttractant).toBe(false)
    const life = vi.fn(() => 0)
    expect(updateEnvironment(life, { ...season(6), ...care }, config)).toEqual(care)
    expect(life).not.toHaveBeenCalled()
  })

  it('園では施設の地域の年度だけを更新する', () => {
    const life = vi.fn(() => 0.5)
    const location = { kind: '園', facilityId: 'A-zoo', enteredAt: 5 } as const
    const facility = { id: 'A-zoo', kind: '園', regionId: 'R-zoo' } as const
    const env = updateEnvironment(life, { ...season(5, { location }), facility }, config)
    expect(env.annual?.regionId).toBe('R-zoo')
    expect(env.attractants).toBeUndefined()
    expect(life).toHaveBeenCalledTimes(3)
  })

  it('候補や確率の不備は春の最初の抽選より前に検出する', () => {
    const life = vi.fn(() => 0)
    const spring = season(1)
    expect(() => updateEnvironment(life, spring, { ...config, mastWeights: [] })).toThrow()
    expect(() => updateEnvironment(life, spring, { ...config, harshWinterChance: 2 })).toThrow()
    expect(life).not.toHaveBeenCalled()
  })

  it.each([
    [0, 3, 92],
    [0.8, 3, 68],
    [0, 4, 36],
    [0.2, 4, 40],
  ])('乱数 %d の年度を t=%i で使い、栄養60から%iに更新する', (draw, t, expected) => {
    const environment = updateEnvironment(() => draw, season(1), config)
    const current = updateEnvironment(() => 0.5, { ...season(t), ...environment }, config)
    const result = updateSeasonCondition({ ...season(t), ...current }, trialBearConditionConfig)
    expect(result.state.nutrition).toBe(expected)
  })

  it('森や年度の不一致・情報不足を再抽選で補わない', () => {
    const life = vi.fn(() => 0)
    const first = updateEnvironment(() => 0, season(1), config)
    const summer = { ...season(2), ...first }
    expect(() => updateEnvironment(life, { ...summer, forest: undefined }, config)).toThrow()
    expect(() => updateEnvironment(life, { ...summer, attractants: undefined }, config)).toThrow()
    expect(() => updateEnvironment(life, { ...season(6), ...first }, config)).toThrow()
    expect(() =>
      updateEnvironment(
        life,
        {
          ...summer,
          forest: { ...birth.forest, regionId: 'R-other' },
        },
        config,
      ),
    ).toThrow()
    expect(life).not.toHaveBeenCalled()
  })
})

describe('独立後の春の定着', () => {
  const spring = season(13, { mother: '通常の子別れ済み' })

  it.each([
    ['オス', 0.69, '遠くに定着'],
    ['オス', 0.7, '近くに定着'],
    ['メス', 0.29, '遠くに定着'],
    ['メス', 0.3, '近くに定着'],
  ] as const)('%sの乱数%dで%s、翌春以降は判定しない', (sex, draw, expected) => {
    const input = { ...spring, profile: { ...birth.profile, sex } }
    const life = vi.fn(() => draw)
    const next = settleForest(life, input, config, initial)
    if (!next) throw new Error('定着の判定が必要です')
    expect(next.state.settlement).toBe(expected)
    if (expected === '遠くに定着') {
      expect(next.forest.id).not.toBe(input.profile.birthForestId)
      expect(next.state.location).toEqual({ kind: '野生', forestId: next.forest.id })
    } else {
      expect(next.forest).toEqual(input.forest)
    }
    const later = { ...input, ...next, state: { ...next.state, t: 17 } }
    expect(settleForest(life, later, config, initial)).toBeUndefined()
    expect(life).toHaveBeenCalledTimes(expected === '遠くに定着' ? 3 : 1)
    expect(input.profile.birthForestId).toBe('F-origin')
    expect(input.state.settlement).toBe('未判定')
  })

  it('母を失っていても独立後の最初の機会に判定し、遠くの森だけP10を使う', () => {
    const input = season(17, { mother: '死亡確認による喪失' })
    const life = vi
      .fn(() => 0.2)
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.39)
    const result = settleForest(life, input, config, initial)
    expect(result?.forest).toMatchObject({ nearVillage: true, trappingArea: false })
    expect(life).toHaveBeenCalledTimes(3)
  })

  it('遠くの森のIDが登録済みの出生候補と重ならない', () => {
    const reserved = { id: 'F-origin-far', regionId: birth.forest.regionId } as const
    const birthplace = { ...initial.birthplace, forests: [...initial.birthplace.forests, reserved] }
    const next = settleForest(() => 0, spring, config, { ...initial, birthplace })
    expect(next?.forest.id).toBeDefined()
    expect(birthplace.forests.map((forest) => forest.id)).not.toContain(next?.forest.id)
  })

  it('年齢・季節・独立・現在地の条件外では抽選しない', () => {
    const life = vi.fn(() => 0)
    const care = season(13, {
      mother: '通常の子別れ済み',
      location: {
        kind: '保護',
        facilityId: 'A-care',
        enteredAt: 12,
        returnForestId: birth.forest.id,
      },
    })
    for (const input of [
      season(9, { mother: '通常の子別れ済み' }),
      season(14, { mother: '通常の子別れ済み' }),
      season(13),
      care,
    ]) {
      expect(settleForest(life, input, config, initial)).toBeUndefined()
    }
    const orphan = season(5, { mother: '死亡確認による喪失' })
    expect(settleForest(life, orphan, { ...config, settlementAge: 1 }, initial)).toBeUndefined()
    expect(life).not.toHaveBeenCalled()
  })
})
