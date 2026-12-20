import type { EventId } from '../types/common'
import { stories } from '../data/stories'
import { createRandomStreams, pick } from '../simulation/random'
import type {
  LifeRecord,
  SeasonRecord,
  InternalStep,
  PresentationRecord,
  StorySelection,
} from '../types/record'
import { selectText } from './storySelection'
import type { StoryText } from '../types/story'
import { createLifeReview } from './lifeReview'
import { markRepeated, sceneClaims } from './knowledge'

export type FinishedLife = Extract<LifeRecord, { status: '終了' }>
export const presentationRules = {
  maxScenes: 24,
  versions: {
    stories: 'life-text-v3',
    sceneSelection: 'season-scenes-v2',
    findings: 'notes-v4',
    sources: 'sources-v4',
    cases: 'cases-v2',
  },
}
const zooNames = ['こはく', 'なずな', 'くるみ', 'しずく'] as const
export const familyTitles: Partial<
  Record<NonNullable<InternalStep['reproductionResult']>, string>
> = {
  子別れ: '育てた子との別れ',
  一部喪失: '子の一部を失う',
  全頭喪失: '子をすべて失う',
}
// P09。同順位の出来事が重なった季節は、最も高い順位を採用する。
const firstEventRank: Partial<Record<EventId, number>> = {
  E11: 3,
  E17: 3, // 独り立ち・母の喪失
  E16: 5, // 初出産
  E12: 6,
  E13: 6, // 分散・定着
  E28: 7, // 人気者
}

export interface Scene {
  season: SeasonRecord
  elapsed: number
  entries: { step: SeasonRecord['steps'][number]; description?: StoryText; line?: StoryText }[]
}
export interface LifeReading extends Pick<PresentationRecord, 'selections'> {
  versions: typeof presentationRules.versions
  scenes: (Scene & {
    knowledge: ReturnType<typeof sceneClaims>
    notes: ReturnType<typeof markRepeated>
  })[]
  review: ReturnType<typeof createLifeReview>
  zooName?: string
}

/** 省略する季節も含め、記録順に文章を確定してから表示枠を決める。 */
export function prepareReading(
  record: FinishedLife,
  maxScenes = presentationRules.maxScenes,
  catalog: readonly StoryText[] = stories,
): LifeReading {
  if (!Number.isInteger(maxScenes) || maxScenes < 2)
    throw new RangeError('誕生と終了の2枠が必要です')
  const random = createRandomStreams(record.run.seed).presentation
  const selections: StorySelection[] = []
  const texts = new Map(catalog.map((s) => [s.id, s]))
  const seen = new Set<string>()
  const locations = new Set<string>([record.seasons[0].start.location.kind])
  const candidates = record.seasons.flatMap((season) => {
    let rank = 9
    const entries: Scene['entries'] = []
    for (const step of season.steps) {
      const transition =
        step.before.location.kind !== step.after.location.kind &&
        step.after.location.kind !== '捕獲中' &&
        !locations.has(step.after.location.kind)
      locations.add(step.after.location.kind)
      const returned = step.before.location.kind === '保護' && step.after.location.kind === '野生'
      if (transition || returned) rank = Math.min(rank, 4)
      if (step.kind === '内部処理') {
        if (
          transition ||
          returned ||
          (step.reproductionResult && familyTitles[step.reproductionResult])
        ) {
          entries.push({ step })
          if (step.reproductionResult === '子別れ') rank = Math.min(rank, 5)
        }
        continue
      }
      const selection = selectText(record, season.t, step, catalog, random)
      selections.push(selection)
      entries.push(
        selection.fallback
          ? { step }
          : {
              step,
              description: texts.get(selection.descriptionId),
              line: texts.get(selection.lineId),
            },
      )
      const id = step.eventId
      if (!seen.has(id)) {
        rank = Math.min(rank, firstEventRank[id] ?? 8)
        seen.add(id)
      }
    }
    if (season.t === 0 || season.t === record.ending.recordKey.t) rank = 1
    else if (season.t === 1) rank = Math.min(rank, 2)
    return entries.length || rank <= 2 ? [{ rank, season, entries }] : []
  })
  const chosen = candidates
    .sort((a, b) => a.rank - b.rank || a.season.t - b.season.t)
    .slice(0, maxScenes)
    .sort((a, b) => a.season.t - b.season.t)
  const shownClaims = new Set<string>()
  const review = createLifeReview(record, random)
  return {
    versions: presentationRules.versions,
    selections,
    review,
    zooName: review.zooEnteredAt === undefined ? undefined : pick(random, zooNames),
    scenes: chosen.map(({ season, entries }, i) => {
      const knowledge = sceneClaims(
        entries.map((entry) => entry.step),
        record,
      )
      return {
        season,
        entries,
        elapsed: i ? season.t - chosen[i - 1].season.t : 0,
        knowledge,
        notes: markRepeated(knowledge, shownClaims),
      }
    }),
  }
}

export function moveScene(index: number, direction: -1 | 1, count: number) {
  return Math.max(0, Math.min(count - 1, index + direction))
}
