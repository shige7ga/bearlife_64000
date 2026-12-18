import { prepareReading, type LifeReading } from './presentation/presentation'
import { trialLifeConfig } from './data/lifeSimulation'
import { createLifeRun, simulateLife } from './simulation/lifeSimulation'
import { generateSeed } from './simulation/random'
import { getAge, getSeason } from './simulation/time'
import type { MotherRelation } from './types/bear'
import type { Season, Sex } from './types/common'
import type { LifeRecord } from './types/record'

type FinishedLife = Extract<LifeRecord, { status: '終了' }>

export interface BirthProfile {
  readonly sex: Sex
  readonly region: string
  readonly age: number
  readonly season: Season
  readonly siblings: number
  readonly mother: MotherRelation
  readonly nutrition: number
  readonly health: number
  readonly maxPoints: number
}

export type GameSession =
  | { readonly screen: 'title' }
  | {
      readonly screen: 'birth' | 'playing' | 'review'
      readonly reading: LifeReading
      readonly record: FinishedLife
      readonly birth: BirthProfile
    }

/** 誕生した冬に人生が終わる場合も、最初の季節の開始時点だけを表示する。 */
export function getBirthProfile(record: FinishedLife, config = trialLifeConfig): BirthProfile {
  const { profile, seasons, forests } = record
  const first = seasons[0]
  const origin = forests.find((forest) => forest.id === profile.birthForestId)
  const { birthT, birthplace, maxPoints } = config.initial
  if (first?.t !== birthT) throw new Error('誕生した季節の記録がありません')
  if (origin?.regionId !== birthplace.region.id) throw new Error('出生地域が見つかりません')

  return {
    sex: profile.sex,
    region: birthplace.region.name,
    age: getAge(first.t),
    season: getSeason(first.t),
    siblings: profile.litterSize - 1,
    mother: first.start.mother,
    nutrition: first.start.nutrition,
    health: first.start.health,
    maxPoints,
  }
}

/** 開始操作のときだけ一生を生成する。以降の画面では同じ記録を参照する。 */
export function startGame() {
  const run = createLifeRun(generateSeed())
  const record = simulateLife(run)
  return {
    screen: 'birth' as const,
    record,
    reading: prepareReading(record),
    birth: getBirthProfile(record),
  }
}
