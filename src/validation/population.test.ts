import { describe, expect, it } from 'vitest'
import { trialLifeConfig } from '../data/lifeSimulation'
import { prepareReading, type FinishedLife } from '../presentation/presentation'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import { occurred } from '../simulation/eventTestData'
import { checkRecord, type RecordIssue } from './checkRecord'
import { populationStatistics, validatePopulation } from './population'
import { distribution, fraction } from './statistics'

const safe = {
  ...trialLifeConfig,
  lottery: { ...trialLifeConfig.lottery, enabledIds: [] },
  survival: {
    ...trialLifeConfig.survival,
    safetyLimitT: 2,
    basePercent: { early: 0, dependent: 0, young: 0, adult: 0, senior: 0, oldest: 0 },
  },
}

describe('大量検証の集計', () => {
  it('中央値は中央2点の平均を使い、分母が0なら算出不可とする', () => {
    expect(distribution({ 0: 2, 5: 1, 7: 1 })).toMatchObject({
      count: 4,
      min: 0,
      max: 7,
      mean: 3,
      median: 2.5,
    })
    expect(distribution({})).toMatchObject({
      count: 0,
      min: null,
      max: null,
      mean: null,
      median: null,
    })
    expect(fraction(0, 0)).toEqual({ numerator: 0, denominator: 0, rate: null })
    expect(fraction(0, 2).rate).toBe(0)
  })

  it('死亡・上限と各分母を区別し、表示場面と全履歴を別々に数える', () => {
    const dead = simulateLife(
      createLifeRun('0', { sex: 'メス', nutrition: 0, litterSize: 3 }, safe),
      safe,
    )
    const censored = simulateLife(createLifeRun('1', { sex: 'メス', litterSize: 1 }, safe), safe)
    const stats = populationStatistics(safe)
    stats.add(dead, prepareReading(dead), new Map())
    stats.add(
      censored,
      prepareReading(censored, 2, []),
      new Map([['E05', { candidates: 1, selected: 0, expected: 0.5 }]]),
    )
    const result = stats.finish()
    expect(result.birth.siblings).toMatchObject({
      0: { rate: 0.5 },
      1: { rate: 0 },
      2: { rate: 0.5 },
    })
    expect(result.survival).toMatchObject({
      durationAtDeath: { count: 1, mean: 0 },
      observedDuration: { count: 2, mean: 1 },
      safetyLimits: { numerator: 1, denominator: 2 },
      causeAmongDeaths: { 栄養枯渇: { numerator: 1, denominator: 1 } },
      byAgeAndSex: {
        オス: [],
        メス: [
          {
            reached: 2,
            died: 1,
            censored: 1,
            reachedNext: 0,
            nextBirthdayPerKnownOutcome: { numerator: 0, denominator: 1, rate: 0 },
          },
        ],
      },
    })
    expect(result.events.E01).toMatchObject({ occurrences: 2, experienced: { rate: 1 } })
    expect(result.events.E19).toMatchObject({ occurrences: 2, experienced: { rate: 1 } })
    expect(result.events.E05.selectedAmongEligibleIndividuals).toEqual(fraction(0, 1))
    expect(result.events.E07.selectedAmongEligibleIndividuals).toEqual(fraction(0, 0))
    expect(result.events.E05.expectedSelections).toBe(0.5)
    expect(result.points.all.seasons).toBe(3)
    expect(result.presentation.fallbackAll).toEqual(
      fraction(
        prepareReading(censored).selections.length,
        prepareReading(censored).selections.length + prepareReading(dead).selections.length,
      ),
    )
    expect(result.presentation.fallbackVisible.numerator).toBeLessThan(
      result.presentation.fallbackAll.numerator,
    )
    expect(result.family.reproductionBySex.メス.implantPerMating.rate).toBe(null)
  })

  it('指定した連番範囲を同じ結果で再実行でき、観測フックは元の人生を変更しない', () => {
    const range = { startSeed: 123, trials: 8 }
    const first = validatePopulation(range, safe)
    expect(first.range.lastSeed).toBe(130)
    expect(first.lives).toBe(8)
    expect(first.anomalies.flaggedLives).toBe(0)
    expect(validatePopulation(range, safe)).toEqual(first)
    expect(() => validatePopulation({ startSeed: 4294967295, trials: 2 }, safe)).toThrow(RangeError)
    expect(() => validatePopulation({ startSeed: 0, trials: 0 }, safe)).toThrow(RangeError)
    const run = createLifeRun('3')
    const seen: string[] = []
    const observed = simulateLife(run, trialLifeConfig, (draw) => {
      if (draw.optionalSlot === 'イベント選択') seen.push(draw.eventId)
    })
    expect(seen.length).toBeGreaterThan(0)
    expect(observed).toEqual(simulateLife(run))
  })

  it('育児中の喪失と、母の死亡時点で生きていた子の不明扱いを区別する', () => {
    const template = simulateLife(createLifeRun('0', { sex: 'メス', nutrition: 0 }, safe), safe)
    const first = template.seasons[0]
    const nursing = { kind: '育児', bornAt: 20, bornCount: 2, livingCount: 2 } as const
    const pregnant = { kind: '妊娠', implantedAt: 19 } as const
    const oneCub = { ...nursing, livingCount: 1 }
    const birth = occurred('E16', 0, 'born', '後続')
    const lost = occurred('E16', 0, 'born', '節目')
    const life: FinishedLife = {
      ...template,
      ending: { kind: '死亡', cause: '傷病', recordKey: { t: 21, order: 1 } },
      seasons: [
        {
          ...first,
          steps: first.steps.filter((step) => step.kind === 'イベント' && step.eventId !== 'E19'),
        },
        {
          ...first,
          t: 20,
          survival: '生存',
          finish: { ...first.finish, reproduction: nursing },
          steps: [
            {
              ...birth,
              routeKey: 'birth',
              result: { key: 'born', details: { bornCount: 2 } },
              before: { ...birth.before, reproduction: pregnant },
              after: { ...birth.after, reproduction: nursing },
            },
          ],
        },
        {
          ...first,
          t: 21,
          finish: { ...first.finish, reproduction: oneCub },
          steps: [
            {
              kind: '内部処理',
              order: 0,
              action: '家族の変化',
              reproductionResult: '一部喪失',
              before: { ...lost.before, reproduction: nursing },
              after: { ...lost.after, reproduction: oneCub },
            },
            occurred('E19', 1, 'death', '終了'),
          ],
        },
      ],
    }
    const stats = populationStatistics(safe)
    stats.add(life, prepareReading(life), new Map())
    expect(stats.finish().family.reproductionBySex.メス).toMatchObject({
      cubsBorn: 2,
      cubsLost: 1,
      cubsSeparated: 0,
      cubsUnknownAfterDeath: 1,
      firstBirthAge: { mean: 5 },
      firstCompletedCareAge: { mean: null },
      separationPerBirth: { numerator: 0, denominator: 1 },
      unresolvedLitters: 1,
    })
  })

  it('不正な点数、季節、任意枠、繁殖、再出没、入園と終了後の記録を検出する', () => {
    const life = simulateLife(createLifeRun('1', { sex: 'オス' }, safe), safe)
    const [winter, spring, limit] = life.seasons
    const zoo = { kind: '園', enteredAt: 1, facilityId: 'A-zoo' } as const
    const ant = occurred('E06', spring.steps.length, 'eat', '任意枠')
    const errors: RecordIssue[] = []
    checkRecord(
      {
        ...life,
        seasons: [
          winter,
          {
            ...spring,
            start: { ...spring.start, nutrition: 101 },
            finish: { ...spring.finish, location: zoo },
            steps: [
              ...spring.steps,
              { ...ant, before: { ...ant.before, location: zoo } },
              occurred('E16', ant.order + 1, 'born', '後続'),
              occurred('E25', ant.order + 2, 'seenAgain', '任意枠'),
              occurred('E01', ant.order + 3, 'born', '開始'),
            ],
          },
          limit,
          { ...spring, t: 3 },
        ],
      },
      safe,
      (issue) => errors.push(issue),
    )
    expect(errors.map((issue) => issue.code)).toEqual(
      expect.arrayContaining([
        'points-range',
        'calendar-or-scope',
        'wild-event-at-zoo',
        'optional-slot',
        'reproduction',
        'release-history',
        'zoo-entry',
        'once-only',
        'after-end',
      ]),
    )
    expect(errors).toContainEqual(
      expect.objectContaining({ code: 'release-history', t: 1, eventId: 'E25' }),
    )
  })
})
