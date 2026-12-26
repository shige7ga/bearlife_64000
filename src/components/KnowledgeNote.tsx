import { PixelArt } from './PixelArt'
import { isSourceUrl, type sceneClaims } from '../presentation/knowledge'
import { knowledgeIcon } from '../presentation/illustration'
import type { SourceId } from '../types/common'
import type { Citation, ReportedPeriod, Source } from '../types/evidence'

type Knowledge = ReturnType<typeof sceneClaims>
type SourcesById = ReadonlyMap<SourceId, Source>

function periodText(period: ReportedPeriod) {
  return typeof period === 'string' ? period : `${period.from}〜${period.to}`
}

function SourceLinks({
  citations,
  sources,
}: {
  citations: readonly Citation[]
  sources: SourcesById
}) {
  return (
    <ul
      aria-label="この説明の出典"
      className="knowledge-meta mt-1 space-y-2 border-l border-sage pl-3"
    >
      {citations.map(({ sourceId, locator }) => {
        const source = sources.get(sourceId)
        if (!source) return null
        return (
          <li key={`${sourceId}/${locator ?? ''}`}>
            <a
              className="block w-fit py-0.5 font-medium text-forest underline underline-offset-3"
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {source.title}
            </a>
            <p>
              {source.authors.join('・')}（{source.published}） · {source.type} · {source.checked}
              確認
            </p>
            {(locator || source.doi) && (
              <p>{[locator, source.doi && `DOI ${source.doi}`].filter(Boolean).join(' · ')}</p>
            )}
            {source.researchSummaryUrl && isSourceUrl(source.researchSummaryUrl) && (
              <a
                className="inline-block py-0.5 text-forest underline underline-offset-3"
                href={source.researchSummaryUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                研究機関の発表（概要）
              </a>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function KnowledgeNote({
  knowledge,
  review = false,
}: {
  knowledge: Knowledge
  review?: boolean
}) {
  const { claims, examples, sources } = knowledge
  if (!claims.length && !examples.length) return null
  const sourcesById = new Map(sources.map(({ source }) => [source.id, source]))

  return (
    <section
      className="knowledge-note wrap-anywhere"
      aria-label={review ? 'この人生に関連する生態' : '森の豆知識'}
    >
      <details>
        <summary>
          <PixelArt id={review ? 'research' : knowledgeIcon(claims[0]?.id)} className="art-icon" />
          {review ? 'この人生の生態と出典' : '森の豆知識'}
        </summary>
        <div className="ps-3 pb-2">
          {claims.map(({ id, claim }) => (
            <details key={id} className="knowledge-entry">
              <summary>
                {claim.text}
                <span className="knowledge-meta block">{claim.basis}</span>
              </summary>
              <SourceLinks citations={claim.citations} sources={sourcesById} />
              <div className="knowledge-meta mt-3 pb-3">
                <p>
                  対象 {claim.subjects.species}（{claim.subjects.setting}） · {claim.scope.region}
                </p>
                <p>
                  標本・資料 {claim.subjects.sample} · 年齢 {claim.scope.age} · 性別{' '}
                  {claim.scope.sex} · 調査期間 {periodText(claim.scope.period)}
                </p>
                {claim.measure && (
                  <p>
                    方法 {claim.measure.method}
                    {claim.measure.interval &&
                      `。 ${claim.measure.interval.level ?? ''}％${claim.measure.interval.kind} ${claim.measure.interval.lower}〜${claim.measure.interval.upper}${claim.measure.unit}`}
                  </p>
                )}
                <p className="mt-2">{claim.limits}</p>
              </div>
            </details>
          ))}
          {examples.length > 0 && (
            <section className="mt-4">
              <h3 className="font-semibold">実際に報告されたクマの事例</h3>
              <p className="knowledge-meta mb-2">この人生とは別に報告された事例です。</p>
              {examples.map((example) => (
                <details key={example.id} className="knowledge-entry">
                  <summary>{example.summary}</summary>
                  <SourceLinks
                    citations={example.sourceIds.map((sourceId) => ({ sourceId }))}
                    sources={sourcesById}
                  />
                  <div className="knowledge-meta mt-3 pb-3">
                    <p>
                      発生 {periodText(example.occurred)} · {example.place} · {example.species}
                    </p>
                    <p className="mt-2">{example.limits}</p>
                  </div>
                </details>
              ))}
            </section>
          )}
        </div>
      </details>
    </section>
  )
}
