import type { LifeConfig } from '../data/lifeSimulation'
import type { FinishedLife, LifeReading } from '../presentation/presentation'
import { readParameter } from '../simulation/eventValues'
import { getAge } from '../simulation/time'
import type { EventOccurrence, SeasonRecord } from '../types/record'
import { distribution, fraction, increment, type Histogram } from './statistics'

type Step = SeasonRecord['steps'][number]

function newGroup() {
  return {
    encounters: 0,
    matings: 0,
    implants: 0,
    births: 0,
    implantJudgments: 0,
    implantEligible: 0,
    birthJudgments: 0,
    birthEligible: 0,
    separatedLitters: 0,
    lostLitters: 0,
    unresolvedLitters: 0,
    cubsBorn: 0,
    cubsSeparated: 0,
    cubsLost: 0,
    cubsUnknownAfterDeath: 0,
    firstMatingAges: {} as Histogram,
    firstBirthAges: {} as Histogram,
    firstSeparatedAges: {} as Histogram,
    litterSizes: {} as Histogram,
    lifetimeBirths: {} as Histogram,
    lifetimeCubs: {} as Histogram,
  }
}

export function reproductionStats(config: LifeConfig) {
  const groups = { オス: newGroup(), メス: newGroup() }
  const parameters = config.lottery.parameters
  const implantNutrition = readParameter(parameters, 'P25.minNutrition', '閾値', '点')
  const implantHealth = readParameter(parameters, 'P25.minHealth', '閾値', '点')
  const birthMin = readParameter(parameters, 'P26.minCondition', '閾値', '点')
  function add(life: FinishedLife, review: LifeReading['review']) {
    const group = groups[life.profile.sex]
    group.encounters += review.encounters
    group.matings += review.matings
    group.implants += review.implantations
    group.births += review.births
    group.cubsBorn += review.cubs
    group.cubsSeparated += review.separated
    group.cubsLost += review.lost
    increment(group.lifetimeBirths, review.births)
    increment(group.lifetimeCubs, review.cubs)
    const first: Partial<Record<'mating' | 'birth' | 'separated', number>> = {}
    const last = life.seasons.at(-1)?.finish.reproduction
    if (last?.kind === '育児' && life.ending.kind === '死亡')
      group.cubsUnknownAfterDeath += last.livingCount
    if (last?.kind === '育児') group.unresolvedLitters++

    for (const season of life.seasons) {
      const age = getAge(season.t)
      for (const step of season.steps) {
        const { before } = step
        if (isEvent(step, 'E14') && step.result.key === 'mated') first.mating ??= age
        if (
          isEvent(step, 'E15') ||
          (step.kind === '内部処理' && step.reproductionResult === '着床不成立')
        ) {
          group.implantJudgments++
          if (
            before.reproduction.kind === '着床待ち' &&
            before.reproduction.matedAt === season.t - 1 &&
            before.nutrition >= implantNutrition &&
            before.health >= implantHealth
          )
            group.implantEligible++
        }
        if (
          isEvent(step, 'E16') ||
          (step.kind === '内部処理' && step.reproductionResult === '出産不成立')
        ) {
          group.birthJudgments++
          if (
            before.reproduction.kind === '妊娠' &&
            before.reproduction.implantedAt === season.t - 1 &&
            before.nutrition >= birthMin &&
            before.health >= birthMin
          )
            group.birthEligible++
          if (isEvent(step, 'E16') && typeof step.result.details?.bornCount === 'number') {
            first.birth ??= age
            increment(group.litterSizes, step.result.details.bornCount)
          }
        }
        if (step.kind === '内部処理' && step.reproductionResult === '子別れ') {
          group.separatedLitters++
          first.separated ??= age
        }
        if (step.kind === '内部処理' && step.reproductionResult === '全頭喪失') group.lostLitters++
      }
    }
    if (first.mating !== undefined) increment(group.firstMatingAges, first.mating)
    if (first.birth !== undefined) increment(group.firstBirthAges, first.birth)
    if (first.separated !== undefined) increment(group.firstSeparatedAges, first.separated)
  }

  const finish = (group: ReturnType<typeof newGroup>, female: boolean) => ({
    encounters: group.encounters,
    matingPerEncounter: fraction(group.matings, group.encounters),
    implantPerMating: fraction(group.implants, female ? group.matings : 0),
    implantPerEligibleJudgment: fraction(group.implants, group.implantEligible),
    matingWithoutImplantJudgment: female ? group.matings - group.implantJudgments : null,
    birthPerImplant: fraction(group.births, group.implants),
    birthPerEligibleJudgment: fraction(group.births, group.birthEligible),
    implantWithoutBirthJudgment: group.implants - group.birthJudgments,
    separationPerBirth: fraction(group.separatedLitters, group.births),
    implantJudgments: group.implantJudgments,
    birthJudgments: group.birthJudgments,
    lostLitters: group.lostLitters,
    unresolvedLitters: group.unresolvedLitters,
    cubsBorn: group.cubsBorn,
    cubsLost: group.cubsLost,
    cubsSeparated: group.cubsSeparated,
    cubsUnknownAfterDeath: group.cubsUnknownAfterDeath,
    firstMatingAge: distribution(group.firstMatingAges),
    firstBirthAge: distribution(group.firstBirthAges),
    firstCompletedCareAge: distribution(group.firstSeparatedAges),
    litterSize: distribution(group.litterSizes),
    lifetimeBirths: distribution(group.lifetimeBirths),
    lifetimeCubs: distribution(group.lifetimeCubs),
  })
  return {
    add,
    finish: () => ({ オス: finish(groups.オス, false), メス: finish(groups.メス, true) }),
  }
}

function isEvent(step: Step, id: EventOccurrence['eventId']): step is EventOccurrence {
  return step.kind === 'イベント' && step.eventId === id
}
