import {
  cases,
  eventAssumptions,
  eventCases,
  eventNotes,
  findings,
  gameAssumptions,
  mvpSpecies,
  sources,
} from '../data/knowledge'
import { trialLifeConfig } from '../data/lifeSimulation'
import type { CaseId, RegionId, SourceId } from '../types/common'
import type { Case, Citation, Claim, ClaimRef, Source } from '../types/evidence'
import type { LifeRecord, SeasonRecord } from '../types/record'

export const knowledgeCatalog = { cases, eventCases, eventNotes, findings, sources }

export function claimId(ref: ClaimRef) {
  return `${ref.findingId}/${ref.key}`
}

export function isSourceUrl(url: string) {
  if (!url.startsWith('https://')) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
  } catch {
    return false
  }
}

function confirmed(source: Source | undefined): source is Source {
  return !!source && source.checked !== '未確認' && isSourceUrl(source.url)
}

/** 根拠の検索には、実際に起きた経路と結果を使う。研究条件は知見にも表示する。 */
export function sceneClaims(
  steps: readonly SeasonRecord['steps'][number][],
  record: Pick<LifeRecord, 'forests'>,
  species = mvpSpecies,
  catalog = knowledgeCatalog,
) {
  const claims = new Map<string, { id: string; theme: string; claim: Claim }>()
  const examples = new Map<CaseId, Case>()
  const assumptions = new Set<keyof typeof gameAssumptions>()
  const bibliography = new Map<SourceId, { source: Source; locators: Set<string> }>()

  function addSource({ sourceId, locator }: Citation) {
    const source = catalog.sources[sourceId]
    if (!confirmed(source)) return
    const item = bibliography.get(sourceId) ?? { source, locators: new Set<string>() }
    if (locator) item.locators.add(locator)
    bibliography.set(sourceId, item)
  }

  for (const step of steps) {
    if (step.kind !== 'イベント') continue
    const { eventId, routeKey, result, before } = step
    const location = before.location
    const wild = location.kind === '野生' || location.kind === '捕獲中'
    const regionId: RegionId | undefined =
      'forestId' in location
        ? record.forests.find((item) => item.id === location.forestId)?.regionId
        : trialLifeConfig.facilities.find((item) => item.id === location.facilityId)?.regionId
    for (const ref of catalog.eventNotes[eventId] ?? []) {
      if ((ref.route && ref.route !== routeKey) || (ref.result && ref.result !== result.key))
        continue
      const finding = catalog.findings.find((item) => item.id === ref.findingId)
      const claim = finding?.claims.find((item) => item.key === ref.key)
      if (!finding || !claim || claim.subjects.species !== species) continue
      if (claim.basis !== '科学的事実' && claim.basis !== '研究上の推定') continue
      if (claim.scope.regionIds && (!regionId || !claim.scope.regionIds.includes(regionId)))
        continue
      const setting = claim.subjects.setting
      if (!ref.comparison && setting !== '両方' && setting !== (wild ? '野生' : '飼育')) continue
      if (
        !claim.citations.length ||
        !claim.citations.every((ref) => confirmed(catalog.sources[ref.sourceId]))
      )
        continue
      claims.set(claimId(ref), { id: claimId(ref), theme: finding.theme, claim })
      claim.citations.forEach(addSource)
    }
    for (const id of catalog.eventCases[eventId] ?? []) {
      const example = catalog.cases.find((item) => item.id === id && item.species === species)
      if (!example || !example.sourceIds.every((sourceId) => confirmed(catalog.sources[sourceId])))
        continue
      examples.set(id, example)
      example.sourceIds.forEach((sourceId) => addSource({ sourceId }))
    }
    for (const id of eventAssumptions[eventId] ?? []) assumptions.add(id)
    if (eventId === 'E19' && result.key === 'death') assumptions.add('P32')
    if (eventId === 'E19' && result.key === 'limit') assumptions.add('P34')
  }

  return {
    claims: [...claims.values()],
    examples: [...examples.values()],
    assumptions: [...assumptions],
    sources: [...bibliography.values()],
  }
}

export function markRepeated(notes: ReturnType<typeof sceneClaims>, seen: Set<string>) {
  return notes.claims.map(({ id, ...note }) => {
    const repeated = seen.has(id)
    seen.add(id)
    return { id, ...note, repeated }
  })
}
