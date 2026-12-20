import { trialLifeConfig, type LifeConfig } from '../data/lifeSimulation'
import { milestoneNames, stories } from '../data/stories'
import {
  prepareReading,
  presentationRules,
  type FinishedLife,
  type LifeReading,
} from '../presentation/presentation'
import type { LotteryResult } from '../simulation/eventLottery'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import { getAge, getSeason } from '../simulation/time'
import type { EventId, Sex } from '../types/common'
import { checkRecord, type RecordIssue } from './checkRecord'
import { reproductionStats } from './reproductionStats'
import { distribution, fraction, increment, ratioByKey, type Histogram } from './statistics'

export interface ValidationRange {
  startSeed: number
  trials: number
}

const sexes = ['オス', 'メス'] as const
const deathCauses = ['自然死', '栄養枯渇', '傷病', '事故', '人為死', '死因不詳']
const locationNames = ['野生', '保護', '園'] as const
const stepsKey = (t: number, order: number) => `${t}/${order}`

function statistic() {
  return { occurrences: 0, individuals: 0 }
}

function eventStatistics() {
  return {
    ...statistic(),
    repeatIndividuals: 0,
    candidates: 0,
    candidateIndividuals: 0,
    selected: 0,
    selectedIndividuals: 0,
    expectedSelections: 0,
    visible: 0,
    byAge: {} as Histogram,
    bySeason: {} as Histogram,
    byLocation: {} as Histogram,
  }
}

function pointsStats() {
  return { nutrition: {} as Histogram, health: {} as Histogram, seasons: 0 }
}

function annualSurvival(deaths: Histogram, censored: Histogram, born: number) {
  const ages = Object.keys({ ...deaths, ...censored }).map((t) => getAge(Number(t)))
  let reached = born
  const rows = []
  for (let age = 0; age <= Math.max(-1, ...ages); age++) {
    const seasons = [0, 1, 2, 3].map((offset) => age * 4 + offset)
    const died = seasons.reduce((sum, t) => sum + (deaths[t] ?? 0), 0)
    const observedOnly = seasons.reduce((sum, t) => sum + (censored[t] ?? 0), 0)
    const reachedNext = reached - died - observedOnly
    rows.push({
      age,
      reached,
      died,
      censored: observedOnly,
      reachedNext,
      survivalFromBirth: fraction(reached, born),
      nextBirthdayPerKnownOutcome: fraction(reachedNext, reached - observedOnly),
    })
    reached = reachedNext
  }
  return rows
}

type OptionalCounts = Map<EventId, { candidates: number; selected: number; expected: number }>

export function populationStatistics(config: LifeConfig) {
  const born: Record<Sex, number> = { オス: 0, メス: 0 }
  const siblings: Histogram = {}
  const deathCounts: Histogram = {}
  const duration = { オス: {} as Histogram, メス: {} as Histogram }
  const censoring = { オス: {} as Histogram, メス: {} as Histogram }
  const allDeaths: Histogram = {}
  const allObservations: Histogram = {}
  let juveniles = 0
  let independent = 0
  let underSixMonths = 0
  let underOneYear = 0
  const mature = { オス: 0, メス: 0 }
  let mothersLost = 0
  let safetyLimits = 0
  const reproductive = reproductionStats(config)
  const encounterGroups = {
    appearances: statistic(),
    captures: statistic(),
    recaptures: statistic(),
    managementCaptures: statistic(),
    incidentalCaptures: statistic(),
    releases: statistic(),
    returnVisits: statistic(),
    careAdmissions: statistic(),
    careReturns: statistic(),
    zooEntries: statistic(),
    popularity: statistic(),
  }
  const zooDuration: Histogram = {}
  const routeCohorts = {
    seenAndReleased: 0,
    capturedThenProtected: 0,
    capturedIndividualsWithAdmission: 0,
  }
  const eventIds = new Set([
    ...Object.keys(milestoneNames),
    ...config.lottery.events.map((event) => event.id),
  ])
  const events = Object.fromEntries([...eventIds].sort().map((id) => [id, eventStatistics()]))
  const seasonalPoints = {
    all: pointsStats(),
    野生: pointsStats(),
    保護: pointsStats(),
    園: pointsStats(),
  }
  const seasonCounts: Histogram = { 春: 0, 夏: 0, 秋: 0, 冬: 0 }
  const slots: Histogram = {}
  const survivalBySeasonGroup: Record<string, { seasons: number; deaths: number }> = {}
  const sceneCounts: Histogram = {}
  const descriptions = Object.fromEntries(
    stories.filter((row) => row.kind === '描写').map((row) => [row.id, 0]),
  )
  const lines = Object.fromEntries(
    stories.filter((row) => row.kind === 'セリフ').map((row) => [row.id, 0]),
  )
  const visibleDescriptions: Histogram = { ...descriptions }
  const visibleLines: Histogram = { ...lines }
  const fallbackByEvent: Histogram = {}
  let selections = 0
  let fallbacks = 0
  let visibleSelections = 0
  let visibleFallbacks = 0
  let lives = 0

  function addEncounter(key: keyof typeof encounterGroups, occurrences: number) {
    encounterGroups[key].occurrences += occurrences
    encounterGroups[key].individuals += Number(occurrences > 0)
  }

  function add(life: FinishedLife, reading: LifeReading, optional: OptionalCounts) {
    lives++
    const { review } = reading
    const { sex } = life.profile
    const end = life.ending.recordKey.t
    born[sex]++
    increment(siblings, life.profile.litterSize - 1)
    increment(allObservations, end)
    independent += Number(end >= config.growth.independenceT)
    mature[sex] += Number(getAge(end) >= config.growth.maturityAge[sex])
    mothersLost += Number(review.motherLost)
    if (life.ending.kind === '死亡') {
      increment(deathCounts, life.ending.cause)
      increment(duration[sex], end)
      increment(allDeaths, end)
      juveniles += Number(end < config.growth.independenceT)
      underSixMonths += Number(end < 2)
      underOneYear += Number(end < 4)
    } else {
      safetyLimits++
      increment(censoring[sex], end)
    }
    reproductive.add(life, review)

    const visible = new Set(
      reading.scenes.flatMap(({ season, entries }) =>
        entries
          .filter(({ step }) => step.kind === 'イベント')
          .map(({ step }) => stepsKey(season.t, step.order)),
      ),
    )
    increment(sceneCounts, reading.scenes.length)
    for (const selection of reading.selections) {
      selections++
      const { t, order } = selection.recordKey
      const shown = visible.has(stepsKey(t, order))
      visibleSelections += Number(shown)
      if (selection.fallback) {
        fallbacks++
        visibleFallbacks += Number(shown)
        const step = life.seasons[t]?.steps[order]
        if (step?.kind === 'イベント') increment(fallbackByEvent, step.eventId)
      } else {
        increment(descriptions, selection.descriptionId)
        increment(lines, selection.lineId)
        if (shown) {
          increment(visibleDescriptions, selection.descriptionId)
          increment(visibleLines, selection.lineId)
        }
      }
    }
    const lifeEvents: Histogram = {}
    let visited = false
    let couldReturn = false
    let captureCare = 0
    let priorReleaseT: number | undefined
    for (const season of life.seasons) {
      const { t, finish } = season
      const age = getAge(t)
      const time = getSeason(t)
      if (season.survival !== '上限で判定なし') {
        increment(seasonCounts, time)
        increment(slots, season.optionalSlot)
        for (const points of [seasonalPoints.all, seasonalPoints[finish.location.kind]]) {
          points.seasons++
          increment(points.nutrition, finish.nutrition)
          increment(points.health, finish.health)
        }
        const key = `${age}/${sex}/${finish.location.kind}`
        const seasonGroup = (survivalBySeasonGroup[key] ??= { seasons: 0, deaths: 0 })
        seasonGroup.seasons++
        seasonGroup.deaths += Number(season.survival === '死亡')
        if (priorReleaseT !== undefined && priorReleaseT < t) couldReturn = true
      }
      for (const step of season.steps) {
        if (step.kind !== 'イベント') continue
        const { eventId } = step
        const event = (events[eventId] ??= eventStatistics())
        const location = step.before.location.kind === '捕獲中' ? '野生' : step.before.location.kind
        event.occurrences++
        increment(event.byAge, age)
        increment(event.bySeason, time)
        increment(event.byLocation, location)
        event.visible += Number(visible.has(stepsKey(t, step.order)))
        increment(lifeEvents, eventId)
        if (eventId === 'E20') visited = true
        if (eventId === 'E24' && visited) priorReleaseT ??= t
        if (eventId === 'E26' && step.routeKey === 'afterCapture') captureCare++
      }
    }
    for (const [id, count] of Object.entries(lifeEvents)) {
      events[id].individuals++
      events[id].repeatIndividuals += Number(count > 1)
    }
    for (const [id, tally] of optional) {
      events[id].candidates += tally.candidates
      events[id].candidateIndividuals++
      events[id].selected += tally.selected
      events[id].selectedIndividuals += Number(tally.selected > 0)
      events[id].expectedSelections += tally.expected
    }
    addEncounter('appearances', review.appearances)
    addEncounter('captures', review.captures)
    addEncounter('recaptures', review.recaptures)
    addEncounter('managementCaptures', review.managementCaptures)
    addEncounter('incidentalCaptures', review.incidentalCaptures)
    addEncounter('releases', review.releases)
    addEncounter('returnVisits', lifeEvents.E25 ?? 0)
    addEncounter('careAdmissions', review.careAdmissions)
    addEncounter('careReturns', review.careReturns)
    addEncounter('zooEntries', Number(review.zooEnteredAt !== undefined))
    addEncounter('popularity', Number(review.becamePopular))
    if (review.zooEnteredAt !== undefined) increment(zooDuration, review.zooSeasons)
    routeCohorts.seenAndReleased += Number(couldReturn)
    routeCohorts.capturedThenProtected += captureCare
    routeCohorts.capturedIndividualsWithAdmission += Number(captureCare > 0)
  }

  function finish() {
    const deaths = lives - safetyLimits
    const pointSummary = (points: ReturnType<typeof pointsStats>) => {
      const metric = (counts: Histogram) => ({
        ...distribution(counts),
        atMin: fraction(counts[config.condition.minPoints] ?? 0, points.seasons),
        atMax: fraction(counts[config.condition.maxPoints] ?? 0, points.seasons),
      })
      return {
        seasons: points.seasons,
        nutrition: metric(points.nutrition),
        health: metric(points.health),
      }
    }
    return {
      lives,
      birth: {
        sex: ratioByKey(born, lives, [...sexes]),
        siblings: ratioByKey(siblings, lives, ['0', '1', '2']),
      },
      survival: {
        durationAtDeath: distribution(allDeaths),
        observedDuration: distribution(allObservations),
        safetyLimits: fraction(safetyLimits, lives),
        causeAmongDeaths: ratioByKey(deathCounts, deaths, deathCauses),
        beforeSummer: fraction(underSixMonths, lives),
        beforeFirstBirthday: fraction(underOneYear, lives),
        beforeIndependence: fraction(juveniles, lives),
        reachedIndependence: fraction(independent, lives),
        reachedMaturity: Object.fromEntries(
          sexes.map((sex) => [sex, fraction(mature[sex], born[sex])]),
        ),
        byAgeAndSex: Object.fromEntries(
          sexes.map((sex) => [sex, annualSurvival(duration[sex], censoring[sex], born[sex])]),
        ),
        gameDeathsPerSeasonByAgeSexLocation: Object.fromEntries(
          Object.entries(survivalBySeasonGroup).map(([key, { deaths, seasons }]) => [
            key,
            fraction(deaths, seasons),
          ]),
        ),
      },
      family: {
        mothersLost: fraction(mothersLost, lives),
        reproductionBySex: reproductive.finish(),
      },
      encounters: {
        ...Object.fromEntries(
          Object.entries(encounterGroups).map(([key, { occurrences, individuals }]) => [
            key,
            { occurrences, experienced: fraction(individuals, lives) },
          ]),
        ),
        recapturedAmongCaptured: fraction(
          encounterGroups.recaptures.individuals,
          encounterGroups.captures.individuals,
        ),
        managedCapturesPerAppearance: fraction(
          encounterGroups.managementCaptures.occurrences,
          encounterGroups.appearances.occurrences,
        ),
        releasedPerCapture: fraction(
          encounterGroups.releases.occurrences,
          encounterGroups.captures.occurrences,
        ),
        reappearedAfterPriorVisitAndRelease: fraction(
          encounterGroups.returnVisits.individuals,
          routeCohorts.seenAndReleased,
        ),
        admittedAfterCapturePerCapture: fraction(
          routeCohorts.capturedThenProtected,
          encounterGroups.captures.occurrences,
        ),
        admittedAfterCaptureAmongCaptured: fraction(
          routeCohorts.capturedIndividualsWithAdmission,
          encounterGroups.captures.individuals,
        ),
        returnedAmongProtected: fraction(
          encounterGroups.careReturns.individuals,
          encounterGroups.careAdmissions.individuals,
        ),
        zooAmongProtected: fraction(
          encounterGroups.zooEntries.individuals,
          encounterGroups.careAdmissions.individuals,
        ),
        popularityAmongZoo: fraction(
          encounterGroups.popularity.individuals,
          encounterGroups.zooEntries.individuals,
        ),
        zooDuration: distribution(zooDuration),
      },
      events: Object.fromEntries(
        Object.entries(events).map(([id, event]) => [
          id,
          {
            occurrences: event.occurrences,
            experienced: fraction(event.individuals, lives),
            repeated: fraction(event.repeatIndividuals, event.individuals),
            visible: fraction(event.visible, event.occurrences),
            byAge: event.byAge,
            bySeason: event.bySeason,
            byLocation: event.byLocation,
            selectedOnEligibleSeason: fraction(event.selected, event.candidates),
            selectedAmongEligibleIndividuals: fraction(
              event.selectedIndividuals,
              event.candidateIndividuals,
            ),
            expectedSelections: event.candidates === 0 ? null : event.expectedSelections,
          },
        ]),
      ),
      seasonCounts,
      points: Object.fromEntries(
        (['all', ...locationNames] as const).map((key) => [key, pointSummary(seasonalPoints[key])]),
      ),
      optional: {
        bySlot: ratioByKey(slots, seasonalPoints.all.seasons, [
          '対象外',
          '候補なし',
          '静かな季節',
          'イベント選択',
        ]),
        noOptionalEvent: fraction(
          seasonalPoints.all.seasons - (slots['イベント選択'] ?? 0),
          seasonalPoints.all.seasons,
        ),
        noOptionalEventAmongAttempted: fraction(
          (slots['候補なし'] ?? 0) + (slots['静かな季節'] ?? 0),
          seasonalPoints.all.seasons - (slots['対象外'] ?? 0),
        ),
      },
      presentation: {
        sceneCount: distribution(sceneCounts),
        fallbackAll: fraction(fallbacks, selections),
        fallbackVisible: fraction(visibleFallbacks, visibleSelections),
        fallbackByEvent,
        descriptions,
        lines,
        visibleDescriptions,
        visibleLines,
      },
    }
  }
  return { add, finish }
}

export function validatePopulation(range: ValidationRange, config = trialLifeConfig) {
  const { startSeed, trials } = range
  if (
    !Number.isSafeInteger(trials) ||
    trials < 1 ||
    !Number.isSafeInteger(startSeed) ||
    startSeed < 0 ||
    startSeed + trials > 2 ** 32
  ) {
    throw new RangeError('試行回数は正の整数、シード集合は0〜4294967295の範囲で指定してください')
  }
  const summary = populationStatistics(config)
  const counts: Histogram = {}
  const samples: (Partial<Omit<RecordIssue, 'code'>> & {
    seed: string
    code: string
    message?: string
  })[] = []
  let flaggedLives = 0
  const version = createLifeRun(String(startSeed), undefined, config).versions
  for (let i = 0; i < trials; i++) {
    const seed = String(startSeed + i)
    const run = createLifeRun(seed, undefined, config)
    const optional: OptionalCounts = new Map()
    let flagged = false
    function report(issue: Omit<(typeof samples)[number], 'seed'>) {
      flagged = true
      increment(counts, issue.code)
      if (samples.length < 12) samples.push({ seed, ...issue })
    }
    try {
      const life = simulateLife(run, config, (selection: LotteryResult) => {
        const totalWeight = selection.candidates.reduce(
          (total, candidate) => total + candidate.weight,
          0,
        )
        for (const candidate of selection.candidates) {
          if (candidate.kind !== 'イベント') continue
          const tally = optional.get(candidate.eventId) ?? {
            candidates: 0,
            selected: 0,
            expected: 0,
          }
          tally.candidates++
          tally.expected += candidate.weight / totalWeight
          tally.selected += Number(
            selection.optionalSlot === 'イベント選択' && selection.eventId === candidate.eventId,
          )
          optional.set(candidate.eventId, tally)
        }
      })
      checkRecord(life, config, report)
      if (!flagged) summary.add(life, prepareReading(life), optional)
    } catch (error) {
      report({ code: 'exception', message: error instanceof Error ? error.message : String(error) })
    }
    flaggedLives += Number(flagged)
  }
  return {
    range: { ...range, lastSeed: startSeed + trials - 1 },
    versions: { ...version, ...presentationRules.versions },
    configuration: config,
    anomalies: { flaggedLives, counts, samples },
    ...summary.finish(),
  }
}
