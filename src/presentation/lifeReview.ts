import type { FinishedLife } from './presentation'
import type { EventOccurrence, InternalStep, RecordKey } from '../types/record'
import { pick, type Random } from '../simulation/random'

export interface TimelineEntry {
  key: RecordKey
  step: EventOccurrence | InternalStep
  important: boolean
}

/** 画面に表示されなかった季節も含め、保存された全履歴から集計する。 */
export function createLifeReview(record: FinishedLife, random: Random) {
  const timeline: TimelineEntry[] = []
  const forests = new Set<string>()
  const counts = new Map<string, number>()
  const seen = new Set<string>()
  const highlights: RecordKey[] = []
  const locationKinds = new Set([record.seasons[0].start.location.kind])
  let careReturns = 0
  let recaptures = 0
  let zooEnteredAt: number | undefined
  let zooSeasons = 0
  let firstChildSeparation = false
  let encounters = 0,
    matings = 0,
    births = 0,
    cubs = 0,
    separated = 0,
    lost = 0
  for (const season of record.seasons) {
    if (season.start.location.kind === '野生') forests.add(season.start.location.forestId)
    if (season.finish.location.kind === '野生') forests.add(season.finish.location.forestId)
    if (season.finish.location.kind === '園' && season.survival !== '上限で判定なし') {
      zooEnteredAt ??= season.finish.location.enteredAt
      zooSeasons++
    }
    for (const step of season.steps) {
      const newLocation =
        step.before.location.kind !== step.after.location.kind &&
        step.after.location.kind !== '捕獲中' &&
        !locationKinds.has(step.after.location.kind)
      if (step.after.location.kind !== '捕獲中') locationKinds.add(step.after.location.kind)
      for (const state of [step.before, step.after]) {
        if (state.location.kind === '野生') forests.add(state.location.forestId)
      }
      const returned =
        step.kind === '内部処理' &&
        step.action === '移動' &&
        step.before.location.kind === '保護' &&
        step.after.location.kind === '野生'
      if (returned) careReturns++
      const key = { t: season.t, order: step.order }
      if (newLocation) highlights.push(key)
      if (step.kind === 'イベント') {
        counts.set(step.eventId, (counts.get(step.eventId) ?? 0) + 1)
        const first = !seen.has(step.eventId)
        seen.add(step.eventId)
        const milestone = ['E04', 'E11', 'E12', 'E13', 'E14', 'E16', 'E17', 'E28'].includes(
          step.eventId,
        )
        if (first && milestone) highlights.push(key)
        timeline.push({
          key,
          step,
          important: first || step.eventId === 'E19' || step.eventId === 'E30',
        })
        if (
          (step.eventId === 'E22' || step.eventId === 'E23') &&
          step.result.details?.recapture === true
        )
          recaptures++
        if (step.eventId === 'E14') {
          encounters++
          if (step.result.key === 'mated') matings++
        }
        if (step.eventId === 'E16') {
          births++
          const count = step.result.details?.bornCount
          if (typeof count === 'number') cubs += count
        }
      } else if (
        newLocation ||
        returned ||
        step.reproductionResult === '子別れ' ||
        step.reproductionResult === '一部喪失' ||
        step.reproductionResult === '全頭喪失'
      ) {
        const before = step.before.reproduction
        const after = step.after.reproduction
        if (before.kind === '育児') {
          if (step.reproductionResult === '子別れ') separated += before.livingCount
          else if (step.reproductionResult === '全頭喪失' || step.reproductionResult === '一部喪失')
            lost += before.livingCount - (after.kind === '育児' ? after.livingCount : 0)
        }
        timeline.push({ key, step, important: true })
        if (step.reproductionResult === '子別れ' && !firstChildSeparation) {
          highlights.push(key)
          firstChildSeparation = true
        }
      }
    }
  }
  const birth = timeline.find(
    (entry) => entry.step.kind === 'イベント' && entry.step.eventId === 'E01',
  )
  if (!birth) throw new Error('誕生の記録がありません')
  return {
    timeline,
    highlight: pick(random, highlights) ?? birth.key,
    forests: forests.size,
    eventKinds: counts.size,
    eventCount: [...counts.values()].reduce((a, b) => a + b, 0),
    dens: counts.get('E10') ?? 0,
    encounters,
    matings,
    implantations: counts.get('E15') ?? 0,
    births,
    cubs,
    separated,
    lost,
    motherSeparated: seen.has('E11'),
    motherLost:
      seen.has('E17') ||
      record.seasons.some((season) => season.finish.mother === '死亡確認による喪失'),
    appearances: (counts.get('E20') ?? 0) + (counts.get('E25') ?? 0),
    captures: (counts.get('E22') ?? 0) + (counts.get('E23') ?? 0),
    releases: counts.get('E24') ?? 0,
    managementCaptures: counts.get('E22') ?? 0,
    incidentalCaptures: counts.get('E23') ?? 0,
    recaptures,
    careAdmissions: counts.get('E26') ?? 0,
    careReturns,
    protected: locationKinds.has('保護'),
    zooSeasons,
    zooEnteredAt,
    becamePopular: seen.has('E28'),
  }
}
