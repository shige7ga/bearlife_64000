import { describe, expect, it, vi } from 'vitest'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import { prepareReading } from './presentation'
import { createLifeReview } from './lifeReview'
import type { EventOccurrence, InternalStep } from '../types/record'

describe('人生の振り返り', () => {
  it('全履歴を集計し、元の記録を変更せず同じ代表場面を再現する', () => {
    const record = simulateLife(createLifeRun('42'))
    const original = structuredClone(record)
    const review = prepareReading(record).review
    const events = record.seasons
      .flatMap((season) => season.steps)
      .filter((step) => step.kind === 'イベント')
    expect(review.eventCount).toBe(events.length)
    expect(review.eventKinds).toBe(new Set(events.map((event) => event.eventId)).size)
    expect(review.timeline.filter((entry) => entry.step.kind === 'イベント')).toHaveLength(
      events.length,
    )
    expect(prepareReading(record).review).toEqual(review)
    expect(record).toEqual(original)
  })
  it('誕生した冬に終わる場合は誕生を代表場面とする', () => {
    const record = simulateLife(createLifeRun('42', { nutrition: 0 }))
    const random = vi.fn(() => 0)
    const review = createLifeReview(record, random)
    expect(review.highlight).toEqual({ t: 0, order: 0 })
    expect(random).not.toHaveBeenCalled()
  })
  it('出会いと交尾、出産と頭数、子別れと喪失を全履歴から別々に数える', () => {
    const record = simulateLife(createLifeRun('42', { nutrition: 0, sex: 'メス' }))
    const season = record.seasons[0]
    const birth = season.steps[0] as EventOccurrence
    const child = { kind: '育児' as const, bornAt: 0, bornCount: 3, livingCount: 3 }
    const event = (
      order: number,
      eventId: EventOccurrence['eventId'],
      key: string,
      bornCount?: number,
    ): EventOccurrence => ({
      ...birth,
      order,
      eventId,
      result: { key, details: bornCount === undefined ? undefined : { bornCount } },
    })
    const family = (order: number, result: '一部喪失' | '子別れ'): InternalStep => ({
      kind: '内部処理',
      order,
      action: '家族の変化',
      reproductionResult: result,
      before: {
        ...birth.before,
        reproduction: result === '一部喪失' ? child : { ...child, livingCount: 2 },
      },
      after: {
        ...birth.after,
        reproduction: result === '一部喪失' ? { ...child, livingCount: 2 } : { kind: '平常' },
      },
    })
    const steps = [
      birth,
      event(1, 'E14', 'encounter'),
      event(2, 'E14', 'mated'),
      event(3, 'E15', 'implanted'),
      event(4, 'E16', 'born', 3),
      family(5, '一部喪失'),
      family(6, '子別れ'),
    ]
    const life = { ...record, seasons: [{ ...season, steps }] }
    const review = createLifeReview(life, () => 0)
    expect(review).toMatchObject({
      encounters: 2,
      matings: 1,
      implantations: 1,
      births: 1,
      cubs: 3,
      lost: 1,
      separated: 2,
      eventCount: 5,
      eventKinds: 4,
    })
    expect(review.timeline.map((item) => item.key.order)).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})
