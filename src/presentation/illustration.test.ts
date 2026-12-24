import { describe, expect, it } from 'vitest'
import { occurred } from '../simulation/eventTestData'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import type { Location } from '../types/bear'
import { knowledgeIcon, lifeIllustration, sceneEventIcon } from './illustration'

const life = simulateLife(createLifeRun('42', { nutrition: 0 }))
const first = life.seasons[0]
const cub = first.finish
const independent = { ...cub, mother: '通常の子別れ済み' } as const
const care: Location = {
  kind: '保護',
  enteredAt: 1,
  facilityId: 'A-care',
  returnForestId: life.profile.birthForestId,
}
const zoo: Location = { kind: '園', enteredAt: 19, facilityId: 'A-zoo' }

describe('人生記録の挿絵', () => {
  it.each([
    [0, 'birthDen', 'newborn'],
    [1, 'spring', 'family'],
    [2, 'summer', 'family'],
    [3, 'autumn', 'family'],
    [4, 'winter', 'family'],
  ])('t=%iでは成長段階と季節から%sと%sを選ぶ', (t, landscape, bear) => {
    expect(lifeIllustration(t, cub, 'メス')).toEqual({ bear, landscape })
  })

  it('独り立ちと成熟の進み方を使い、実際に母子が揃う場面だけ親子を描く', () => {
    const orphan = { ...cub, mother: '死亡確認による喪失' } as const
    expect(lifeIllustration(2, orphan, 'メス').bear).toBe('young')
    expect(lifeIllustration(6, independent, 'オス').bear).toBe('young')
    expect(lifeIllustration(12, independent, 'オス').bear).toBe('adult')
    expect(lifeIllustration(12, independent, 'メス').bear).toBe('young')
    expect(lifeIllustration(16, independent, 'メス').bear).toBe('adult')
    const parenting = {
      ...independent,
      reproduction: { kind: '育児', bornAt: 20, bornCount: 1, livingCount: 1 },
    } as const
    expect(lifeIllustration(21, parenting, 'メス').bear).toBe('family')
  })

  it('保護と園の生活時には施設の絵を使い、母が同行していなくても進める', () => {
    expect(lifeIllustration(2, { ...cub, location: care }, 'メス')).toEqual({
      bear: 'young',
      landscape: 'care',
    })
    expect(lifeIllustration(20, { ...independent, location: zoo }, 'メス')).toEqual({
      bear: 'adult',
      landscape: 'zoo',
    })
  })

  it.each(['encounter', 'mated'])('夏に記録された出会い（%s）にだけ専用の挿絵を選ぶ', (result) => {
    const encounter = occurred('E14', 1, result)
    expect(lifeIllustration(18, independent, 'メス', [encounter])).toEqual({
      landscape: 'courtship',
    })
    expect(lifeIllustration(18, independent, 'メス')).toEqual({
      bear: 'adult',
      landscape: 'summer',
    })
    expect(lifeIllustration(19, independent, 'メス', [occurred('E15')]).landscape).toBe('autumn')
    expect(
      lifeIllustration(22, { ...independent, location: zoo }, 'メス', [encounter]).landscape,
    ).toBe('zoo')
  })

  it('実際に起きた出来事に優先順で1点だけ添え、未割り当ての出来事には添えない', () => {
    const birth = { ...first, t: 20, steps: [occurred('E10', 1), occurred('E16', 2)] }
    expect(sceneEventIcon(birth)).toEqual({ icon: 'nursing', order: 2 })
    expect(sceneEventIcon({ ...first, t: 2, steps: [occurred('E06', 1)] })).toEqual({
      icon: 'ant',
      order: 1,
    })
    expect(
      sceneEventIcon({ ...first, steps: [occurred('E07', 1), occurred('E19', 2)] }),
    ).toBeUndefined()
    for (const location of [care, zoo]) {
      expect(sceneEventIcon({ ...birth, finish: { ...birth.finish, location } })).toBeUndefined()
    }
  })
})

it('注釈の知見に合う小アイコンを再利用し、対応がなければ研究ノートを使う', () => {
  expect(knowledgeIcon('B05/ants')).toBe('ant')
  expect(knowledgeIcon('B06/oak')).toBe('acorn')
  expect(knowledgeIcon('B08/winter')).toBe('den')
  expect(knowledgeIcon(undefined)).toBe('research')
  expect(knowledgeIcon('B14/capture')).toBe('research')
})
