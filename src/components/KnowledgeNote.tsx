import { PixelArt } from './PixelArt'
import { gameAssumptions } from '../data/knowledge'
import type { sceneClaims } from '../presentation/knowledge'
import { knowledgeIcon } from '../presentation/illustration'
import type { ReportedPeriod } from '../types/evidence'

type Knowledge = ReturnType<typeof sceneClaims>

function periodText(period: ReportedPeriod) {
  return typeof period === 'string' ? period : `${period.from}〜${period.to}`
}

export function KnowledgeNote({
  knowledge,
  repeated = [],
  showPoints = false,
  review = false,
}: {
  knowledge: Knowledge
  repeated?: readonly string[]
  showPoints?: boolean
  review?: boolean
}) {
  const { claims, examples, assumptions, sources } = knowledge
  if (!showPoints && !claims.length && !examples.length && !assumptions.length) return null
  const first = claims.filter(({ id }) => !repeated.includes(id))
  const later = claims.filter(({ id }) => repeated.includes(id))
  const rules = showPoints ? ['P06' as const, ...assumptions] : assumptions

  return (
    <section
      className="knowledge-note wrap-anywhere"
      aria-label={review ? 'この人生に関連する生態' : '森の豆知識'}
    >
      {!review && first.length > 0 && (
        <>
          <h2 className="font-semibold text-forest">
            <PixelArt id={knowledgeIcon(first[0]?.id)} className="art-icon" />
            森の豆知識
          </h2>
          <ul className="space-y-2">
            {first.map(({ id, claim }) => (
              <li key={id}>
                <span className="note block">{claim.basis}</span>
                {claim.text}
              </li>
            ))}
          </ul>
        </>
      )}
      <details>
        <summary>
          {review && <PixelArt id="research" className="art-icon" />}
          {review ? 'この人生に関連する生態と出典' : '研究・出典を詳しく見る'}
        </summary>
        {later.length > 0 && <p className="note">前の場面にも登場した知見を含みます。</p>}
        <div className="space-y-4">
          {claims.map(({ id, theme, claim }) => (
            <article key={id}>
              <h3 className="font-semibold">{theme}</h3>
              <p className="note">
                {claim.basis} · {id}
              </p>
              {(review || repeated.includes(id)) && <p>{claim.text}</p>}
              <p className="note">
                対象 {claim.subjects.species}（{claim.subjects.setting}） · {claim.scope.region}
              </p>
              <p className="note">
                標本・資料 {claim.subjects.sample} · 年齢 {claim.scope.age} · 性別 {claim.scope.sex}{' '}
                · 調査期間 {periodText(claim.scope.period)}
              </p>
              {claim.measure && (
                <p className="note">
                  方法 {claim.measure.method}
                  {claim.measure.interval &&
                    `。 ${claim.measure.interval.level ?? ''}％${claim.measure.interval.kind} ${claim.measure.interval.lower}〜${claim.measure.interval.upper}${claim.measure.unit}`}
                </p>
              )}
              <p className="note">{claim.limits}</p>
              <p className="note">
                根拠{' '}
                {claim.citations
                  .map(({ sourceId, locator }) => [sourceId, locator].filter(Boolean).join(' '))
                  .join(' / ')}
              </p>
            </article>
          ))}
          {rules.length > 0 && (
            <section>
              <h3 className="font-semibold">ゲーム上の仮定</h3>
              <ul className="note space-y-1">
                {rules.map((id) => (
                  <li key={id}>
                    {gameAssumptions[id]}（{id}）
                  </li>
                ))}
              </ul>
            </section>
          )}
          {examples.length > 0 && (
            <section>
              <h3 className="font-semibold">実際に報告されたクマの事例</h3>
              <p className="note">この人生とは別に報告された事例です。</p>
              {examples.map((example) => (
                <article key={example.id} className="mt-2">
                  <p className="note">
                    発生 {periodText(example.occurred)} · {example.place} · {example.species}
                  </p>
                  <p>{example.summary}</p>
                  <p className="note">
                    {example.limits}（{example.sourceIds.join('・')}）
                  </p>
                </article>
              ))}
            </section>
          )}
          {sources.length > 0 && (
            <section>
              <h3 className="font-semibold">参考文献・出典</h3>
              <p className="note">資料は新しいタブで開きます。</p>
              <ul className="space-y-2">
                {sources.map(({ source, locators }) => (
                  <li className="note" key={source.id}>
                    <p>
                      {source.id} · {source.type} · {source.authors.join('・')}（{source.published}
                      ）
                    </p>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {source.title}
                    </a>
                    <p>
                      {source.checked}確認{source.doi && ` · DOI ${source.doi}`}
                    </p>
                    {locators.size > 0 && <p>{[...locators].join(' / ')}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </details>
    </section>
  )
}
