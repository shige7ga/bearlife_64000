import { describe, it, expect, vi } from 'vitest'
import { prepareReading, moveScene, type FinishedLife } from './presentation'
import { selectText } from './storySelection'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import { stories } from '../data/stories'
import type { EventOccurrence, SeasonRecord } from '../types/record'
import type { StoryText } from '../types/story'

const record = simulateLife(createLifeRun('42', { nutrition: 0, litterSize: 1, sex: 'オス' }))
const winter = record.seasons[0]
const birth = winter.steps[0] as EventOccurrence
const end = winter.steps.at(-1) as EventOccurrence
function longLife(): FinishedLife {
  const seasons: SeasonRecord[] = Array.from({ length: 40 }, (_, t) => ({
    ...winter,
    t,
    steps: t === 0 ? [birth] : t === 39 ? [end] : [{ ...birth, eventId: 'E10' }],
  }))
  seasons[30] = {
    ...winter,
    t: 30,
    steps: [{ ...birth, kind: '内部処理', action: '家族の変化', reproductionResult: '子別れ' }],
  }
  return {
    ...record,
    seasons,
    ending: { ...record.ending, recordKey: { t: 39, order: end.order } },
  }
}
describe('季節をまとめた観察記録', () => {
  it('誕生した冬に死亡しても一場面で、終了の声は語り手に限る', () => {
    const { scenes } = prepareReading(record)
    expect(scenes).toHaveLength(1)
    expect(scenes[0].entries.map((e) => e.step)).toEqual(
      winter.steps.filter((s) => s.kind === 'イベント'),
    )
    expect(scenes[0].entries.at(-1)?.line?.speaker).toBe('語り手')
  })
  it('24枠の両端と節目を残し、同順位では早い季節を優先する', () => {
    const life = longLife(),
      before = structuredClone(life)
    const reading = prepareReading(life)
    expect(reading.scenes.map((s) => s.season.t)).toEqual([
      ...Array.from({ length: 22 }, (_, i) => i),
      30,
      39,
    ])
    expect(reading.scenes.at(-1)?.elapsed).toBe(9)
    expect(reading.selections).toHaveLength(39)
    expect(prepareReading(life, 4).scenes.map((s) => s.season.t)).toEqual([0, 1, 30, 39])
    expect(prepareReading(life, 2).selections).toEqual(reading.selections)
    expect(life).toEqual(before)
  })
  it('同じ入力は同じ文章になり、文章の欠落や変更は人生に影響しない', () => {
    const run = createLifeRun('8'),
      life = simulateLife(run)
    const first = prepareReading(life)
    expect(prepareReading(life)).toEqual(first)
    expect(prepareReading(life, 24, []).selections.every((s) => s.fallback)).toBe(true)
    expect(simulateLife(run)).toEqual(life)
  })
  it('複数の固定シードで、表示されない季節を含む実際のイベントに文章が付く', () => {
    let foundFruit = false
    for (let seed = 0; seed < 16; seed++) {
      const life = simulateLife(createLifeRun(String(seed)))
      const reading = prepareReading(life)
      expect(reading.selections, `seed=${seed}`).toHaveLength(reading.review.eventCount)
      expect(
        reading.selections.filter((choice) => choice.fallback),
        `seed=${seed}`,
      ).toEqual([])
      foundFruit ||= reading.review.timeline.some(
        ({ step }) => step.kind === 'イベント' && step.eventId === 'E07',
      )
    }
    expect(foundFruit).toBe(true)
  })
  it('表示位置は両端で止まり、前後に動いて元の場面に戻れる', () => {
    expect(moveScene(0, -1, 4)).toBe(0)
    expect(moveScene(3, 1, 4)).toBe(3)
    expect(moveScene(moveScene(0, 1, 4), -1, 4)).toBe(0)
  })
})
describe('発生時点の条件と創作', () => {
  it.each([
    ['E09', 'explore'],
    ['E09', 'alternative'],
    ['E14', 'encounter'],
    ['E14', 'mated'],
    ['E19', 'limit'],
    ['E19', 'death'],
  ] as const)('%s / %s に合う組を選ぶ', (eventId, result) => {
    const step = { ...birth, eventId, result: { key: result } }
    const choice = selectText(record, 0, step, stories, () => 0)
    expect(choice.fallback).toBe(false)
    if (!choice.fallback) {
      expect(stories.find((s) => s.id === choice.descriptionId)?.pair).toBe(result)
      expect(stories.find((s) => s.id === choice.lineId)?.pair).toBe(result)
    }
  })
  it('条件外・話者不在・異なるpairはフォールバックし、乱数を消費しない', () => {
    const draw = vi.fn(() => 0)
    const desc = stories.find((s) => s.eventId === 'E01' && s.kind === '描写')!
    const line = stories.find((s) => s.eventId === 'E01' && s.kind === 'セリフ')!
    const bad: StoryText[] = [
      { ...line, when: [{ siblings: { gte: 1 } }] },
      { ...line, when: [{ sex: ['メス'] }] },
      { ...line, when: [{ age: { gte: 1 } }] },
      { ...line, pair: 'another' },
      { ...line, speaker: '母' },
      { ...line, when: [{ history: [{ eventId: 'E19' }] }] },
    ]
    const alone = { ...birth, before: { ...birth.before, mother: '通常の子別れ済み' as const } }
    expect(selectText(record, 0, alone, [desc, ...bad], draw).fallback).toBe(true)
    expect(draw).not.toHaveBeenCalled()
  })
  it('全イベントに描写2種とセリフ3種があり、文章IDが重複しない', () => {
    expect(new Set(stories.map((s) => s.id)).size).toBe(stories.length)
    for (const id of new Set(stories.map((s) => s.eventId))) {
      expect(stories.filter((s) => s.eventId === id && s.kind === '描写')).toHaveLength(2)
      expect(stories.filter((s) => s.eventId === id && s.kind === 'セリフ')).toHaveLength(3)
    }
  })
})
