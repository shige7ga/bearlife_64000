import { describe, expect, it } from 'vitest'
import { trialLottery } from '../data/events'
import { milestoneNames, stories } from '../data/stories'
import { occurred } from '../simulation/eventTestData'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import type { EventId, ResultKey, RouteKey } from '../types/common'
import type { EventOccurrence, LifeRecord, StepSnapshot } from '../types/record'
import { selectText } from './storySelection'

const birth = simulateLife(createLifeRun('42', { sex: 'メス', nutrition: 0, litterSize: 1 }))
const base: LifeRecord = { ...birth, status: '進行中', ending: undefined, seasons: [] }
const zoo: StepSnapshot['location'] = { kind: '園', facilityId: 'A-zoo', enteredAt: 20 }
const captured: StepSnapshot['location'] = {
  kind: '捕獲中',
  forestId: birth.profile.birthForestId,
  reason: '管理目的',
}

function event(
  id: EventId,
  routeKey: RouteKey,
  result: ResultKey,
  before: Partial<StepSnapshot> = {},
  order = 3,
): EventOccurrence {
  const step = occurred(id, order, result)
  return { ...step, routeKey, before: { ...step.before, ...before } }
}

function past(t: number, ...steps: EventOccurrence[]) {
  return { ...birth.seasons[0], t, steps }
}

const released = { ...base, seasons: [past(6, occurred('E20')), past(7, occurred('E24'))] }

// 必須・後続・終了を含む、実際に生成される経路と結果。珍しい経路も直接照合する。
const routes = [
  ['E01', 'start', 'born', 0],
  ['E02', 'family', 'introduced', 0],
  ['E03', 'nursing', 'nursed', 0],
  ['E04', 'spring', 'emerged', 1],
  ['E05', 'leaves', 'eat', 1],
  ['E06', 'ants', 'eat', 2],
  ['E07', 'fruit', 'eat', 2],
  ['E08', 'acorns', 'eat', 3],
  ['E09', 'search', 'alternative', 3],
  ['E09', 'search', 'explore', 3],
  ['E10', 'winter', 'denned', 4],
  ['E11', 'independence', 'separated', 6],
  ['E12', 'settle', 'far', 13],
  ['E13', 'settle', 'near', 13],
  ['E14', 'encounter', 'encounter', 18],
  ['E14', 'encounter', 'mated', 18],
  ['E15', 'implant', 'implanted', 19],
  ['E16', 'birth', 'born', 20],
  ['E17', 'orphan', 'lostMother', 2],
  ['E18', 'lowReserve', 'lowReserve', 4],
  ['E19', 'end', 'death', 4],
  ['E19', 'end', 'limit', 160],
  ['E20', 'approach', 'eat', 10],
  ['E22', 'managed', 'captured', 10],
  ['E23', 'bycatch', 'captured', 10],
  ['E24', 'release', 'released', 10, captured],
  ['E25', 'returnVisit', 'seenAgain', 10],
  ['E26', 'direct', 'admitted', 10],
  ['E26', 'afterCapture', 'admitted', 10, captured],
  ['E27', 'arrival', 'care', 20, zoo],
  ['E27', 'daily', 'care', 21, zoo],
  ['E28', 'known', 'known', 22, zoo],
  ['E30', 'end', 'death', 10, captured],
  ['E31', 'remove', 'removed', 9],
  ['E32', 'injury', 'accident', 10],
  ['E32', 'injury', 'illness', 10],
  ['E32', 'zooInjury', 'accident', 21, zoo],
  ['E32', 'zooInjury', 'illness', 21, zoo],
] as const satisfies readonly (readonly [
  EventId,
  RouteKey,
  ResultKey,
  number,
  StepSnapshot['location']?,
])[]

describe('MVPのイベントと文章', () => {
  it('30種類のイベントすべてに文章があり、登録済みの経路と結果を照合する', () => {
    const ids = new Set(routes.map(([id]) => id))
    expect(ids.size).toBe(30)
    expect(new Set(stories.map(({ eventId }) => eventId))).toEqual(ids)
    expect(
      new Set([...Object.keys(milestoneNames), ...trialLottery.events.map(({ id }) => id)]),
    ).toEqual(ids)
    expect(trialLottery.enabledIds).not.toContain('E21')
    expect(trialLottery.enabledIds).not.toContain('E29')
    for (const definition of trialLottery.events) {
      if (definition.status !== 'MVP候補') continue
      for (const route of definition.routes) {
        const rows = routes.filter(([id, key]) => id === definition.id && key === route.key)
        expect(rows.length, `${definition.id}.${route.key}`).toBeGreaterThan(0)
        const resolution = definition.resolution
        if (resolution.kind === '固定') expect(rows.map((row) => row[2])).toEqual([resolution.key])
        if (resolution.kind === '選択') {
          expect(rows.map((row) => row[2])).toEqual(resolution.options.map(({ key }) => key))
        }
        if (route.mode === '任意') expect(trialLottery.enabledIds).toContain(definition.id)
      }
    }
  })

  it.each(routes)(
    '%s / %s / %s に対応する描写とセリフを選べる',
    (id, routeKey, result, t, location?) => {
      const template = occurred(id).before
      const step = event(id, routeKey, result, {
        location: location ?? template.location,
        mother: '同行中',
      })
      const key = { t, order: step.order }
      const life: LifeRecord =
        result === 'limit'
          ? { ...base, status: '終了', ending: { kind: '安全上限', recordKey: key } }
          : result === 'death'
            ? {
                ...base,
                status: '終了',
                ending: { kind: '死亡', recordKey: key, cause: id === 'E30' ? '人為死' : '自然死' },
              }
            : released
      const choice = selectText(life, t, step, stories, () => 0)
      expect(choice.fallback).toBe(false)
      expect(choice.descriptionId).toMatch(new RegExp(`^T-${id}-D`))
      expect(choice.lineId).toMatch(new RegExp(`^T-${id}-L`))
      if (result === 'death' || result === 'limit') {
        expect(stories.find(({ id }) => id === choice.lineId)?.speaker).toBe('語り手')
      }
    },
  )
})

describe('発生直前の状態と履歴に応じた文章', () => {
  const choose = (life: LifeRecord, t: number, step: EventOccurrence, draw = 0.999) =>
    selectText(life, t, step, stories, () => draw)

  it('ひとりっ子と同腹の子を区別し、母を失った後は母の声を選ばない', () => {
    const family = event('E02', 'family', 'introduced', { mother: '同行中' })
    const siblings = { ...base, profile: { ...base.profile, litterSize: 2 as const } }
    expect(choose(base, 0, family)).toMatchObject({
      descriptionId: 'T-E02-D01',
      lineId: 'T-E02-L03',
    })
    expect(choose(siblings, 0, family)).toMatchObject({
      descriptionId: 'T-E02-D02',
      lineId: 'T-E02-L02',
    })
    const afterLoss = {
      ...family,
      before: { ...family.before, mother: '死亡確認による喪失' as const },
    }
    expect(choose(siblings, 2, afterLoss).fallback).toBe(true)
  })

  it('成長段階・性別・育児の状態を発生直前の記録から読む', () => {
    const spring = event('E05', 'leaves', 'eat', { mother: '同行中' })
    expect(choose(base, 1, spring).descriptionId).toBe('T-E05-D02')
    expect(choose(base, 9, spring).descriptionId).toBe('T-E05-D01')
    const ants = event('E06', 'ants', 'eat')
    expect(choose(base, 2, ants).descriptionId).toBe('T-E06-D02')
    expect(choose(base, 6, ants).descriptionId).toBe('T-E06-D01')
    const far = event('E12', 'settle', 'far')
    expect(choose(base, 17, far).lineId).toBe('T-E12-L02')
    const male = { ...base, profile: { ...base.profile, sex: 'オス' as const } }
    expect(choose(male, 13, far).lineId).toBe('T-E12-L03')
    const nuts = event('E08', 'acorns', 'eat')
    expect(choose(base, 19, nuts).descriptionId).toBe('T-E08-D01')
    const family = event('E08', 'acorns', 'eat', {
      reproduction: { kind: '育児', bornAt: 16, bornCount: 1, livingCount: 1 },
    })
    expect(choose(base, 19, family).descriptionId).toBe('T-E08-D02')
  })

  it('季節・栄養・健康・園の状態で候補を変える', () => {
    const fruit = event('E07', 'fruit', 'eat', { nutrition: 69 })
    expect(choose(base, 2, fruit).descriptionId).toBe('T-E07-D02')
    expect(
      choose(base, 2, { ...fruit, before: { ...fruit.before, nutrition: 70 } }).descriptionId,
    ).toBe('T-E07-D01')
    const visit = event('E20', 'approach', 'eat')
    expect(choose(base, 10, visit).descriptionId).toBe('T-E20-D01')
    expect(choose(base, 11, visit).descriptionId).toBe('T-E20-D02')
    expect(choose(base, 21, event('E32', 'injury', 'illness', { health: 29 })).lineId).toBe(
      'T-E32-L02',
    )
    expect(
      choose(base, 21, event('E32', 'zooInjury', 'illness', { location: zoo, health: 30 })).lineId,
    ).toBe('T-E32-L02')
    expect(
      choose(base, 21, event('E32', 'zooInjury', 'illness', { location: zoo, health: 29 })).lineId,
    ).toBe('T-E32-L03')
  })

  it('初回と再経験を区別し、今の処理と未来の履歴を数えない', () => {
    const den = event('E10', 'winter', 'denned')
    const life = { ...base, seasons: [past(4, den), past(8, den), past(12, den)] }
    expect(choose(life, 4, den).descriptionId).toBe('T-E10-D01')
    expect(choose(life, 8, den).descriptionId).toBe('T-E10-D02')
    const newCub = event('E16', 'birth', 'born', {
      reproduction: { kind: '妊娠', implantedAt: 19 },
    })
    expect(choose({ ...base, seasons: [past(20, newCub)] }, 20, newCub).descriptionId).toBe(
      'T-E16-D01',
    )
    expect(choose({ ...base, seasons: [past(20, newCub)] }, 28, newCub).descriptionId).toBe(
      'T-E16-D02',
    )
  })

  it('放獣前に再出没の文章を出さず、捕獲中も以前の放獣と保護の履歴を読める', () => {
    const revisit = event('E25', 'returnVisit', 'seenAgain')
    const future = {
      ...base,
      seasons: [past(6, occurred('E20')), past(10, occurred('E24', 4)), past(11, occurred('E24'))],
    }
    expect(choose(future, 10, revisit).fallback).toBe(true)
    expect(choose(released, 10, revisit).descriptionId).toBe('T-E25-D02')
    const release = event('E24', 'release', 'released', { location: captured })
    expect(choose(base, 10, release).descriptionId).toBe('T-E24-D01')
    expect(choose(released, 10, release).descriptionId).toBe('T-E24-D02')
    const care = event('E26', 'afterCapture', 'admitted', { location: captured })
    expect(choose(released, 10, care)).toMatchObject({
      descriptionId: 'T-E26-D02',
      lineId: 'T-E26-L02',
    })
    const previousCare = { ...base, seasons: [past(7, occurred('E26'))] }
    expect(choose(previousCare, 10, care)).toMatchObject({
      descriptionId: 'T-E26-D02',
      lineId: 'T-E26-L03',
    })
    expect(choose(previousCare, 10, event('E26', 'direct', 'admitted')).descriptionId).toBe(
      'T-E26-D01',
    )
  })
})
