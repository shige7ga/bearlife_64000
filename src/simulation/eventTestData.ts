// 抽選の単体テスト専用。記録の参照を試すための架空の入力。
import { trialGrowthConfig } from '../data/growth'
import type { EventId } from '../types/common'
import type { EventOccurrence, Phase } from '../types/record'
import type { EventInput } from './eventConditions'

export const autumn: EventInput = {
  profile: { sex: 'メス', litterSize: 2, birthForestId: 'F-origin' },
  state: {
    t: 11,
    nutrition: 50,
    health: 60,
    mother: '通常の子別れ済み',
    location: { kind: '野生', forestId: 'F-next' },
    reproduction: { kind: '平常' },
    settlement: '遠くに定着',
  },
  growth: trialGrowthConfig,
  activity: '活動',
  status: '進行中',
  order: 3,
  optionalSlotUsed: false,
  history: [],
  forest: { id: 'F-next', regionId: 'R-next', kind: '森', nearVillage: false, trappingArea: true },
  annual: { regionId: 'R-next', springT: 9, food: '少', mast: '凶', winter: '厳しい' },
  attractants: { forestId: 'F-next', springT: 9, hasAttractant: false },
}

export function occurred(
  eventId: EventId,
  order = 1,
  result = 'done',
  phase: Phase = '節目',
): EventOccurrence {
  const { location, nutrition, health, mother, settlement, reproduction } = autumn.state
  const before = { location, nutrition, health, mother, settlement, reproduction, phase }
  return {
    kind: 'イベント',
    eventId,
    order,
    routeKey: 'sample',
    result: { key: result },
    before,
    after: before,
  }
}
