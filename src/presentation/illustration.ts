import { trialGrowthConfig } from '../data/growth'
import { getTimeInfo } from '../simulation/time'
import type { PixelArtId } from '../assets/pixelArt'
import type { EventId, Season, Sex } from '../types/common'
import type { SeasonRecord, SeasonSnapshot } from '../types/record'

const landscapeBySeason = {
  春: 'spring',
  夏: 'summer',
  秋: 'autumn',
  冬: 'winter',
} as const satisfies Record<Season, PixelArtId>

type IllustrationState = Pick<SeasonSnapshot, 'mother' | 'reproduction' | 'location'>

/** 所在や家族は画面に表示する記録の時点と揃える。 */
export function lifeIllustration(
  t: number,
  state: IllustrationState,
  sex: Sex,
  steps: SeasonRecord['steps'] = [],
): { bear?: PixelArtId; landscape: PixelArtId } {
  const { location, mother, reproduction } = state
  if (
    location.kind === '野生' &&
    steps.some(
      (step) =>
        step.kind === 'イベント' && step.eventId === 'E14' && step.before.location.kind === '野生',
    )
  ) {
    return { landscape: 'courtship' }
  }

  const { stage, season, isBirth, isMature } = getTimeInfo(t, sex, trialGrowthConfig)
  let bear: PixelArtId = isMature ? 'adult' : 'young'
  if (isBirth) bear = 'newborn'
  else if (
    location.kind === '野生' &&
    (reproduction.kind === '育児' || (stage === '母に依存する時期' && mother === '同行中'))
  ) {
    bear = 'family'
  }

  let landscape: PixelArtId = isBirth ? 'birthDen' : landscapeBySeason[season]
  if (location.kind === '保護') landscape = 'care'
  if (location.kind === '園') landscape = 'zoo'
  return { bear, landscape }
}

// 同一場面なら子育て、冬眠、採食の順に1件だけ添える。
const eventIcons: readonly (readonly [EventId, PixelArtId])[] = [
  ['E16', 'nursing'],
  ['E18', 'den'],
  ['E10', 'den'],
  ['E08', 'acorn'],
  ['E06', 'ant'],
]

export function sceneEventIcon(season: SeasonRecord) {
  if (season.finish.location.kind !== '野生') return undefined
  for (const [eventId, icon] of eventIcons) {
    const step = season.steps.find(
      (item) =>
        item.kind === 'イベント' &&
        item.eventId === eventId &&
        item.before.location.kind === '野生',
    )
    if (step) return { icon, order: step.order }
  }
}

const knowledgeIcons: Partial<Record<string, PixelArtId>> = {
  'B02/family': 'nursing',
  'B02/milk': 'nursing',
  'B05/ants': 'ant',
  'B06/oak': 'acorn',
  'B08/winter': 'den',
  'B10/litter': 'nursing',
}

export function knowledgeIcon(claimId: string | undefined): PixelArtId {
  return (claimId && knowledgeIcons[claimId]) || 'research'
}
