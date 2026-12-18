import type { Claim } from '../types/evidence'
import { sources } from '../data/knowledge'
import bear from '../assets/forest-bear.svg'
export function KnowledgeNote({ claims }: { claims: readonly Claim[] }) {
  if (!claims.length) return null
  return (
    <details className="knowledge-note">
      <summary>
        <img
          src={bear}
          alt=""
          width="64"
          height="24"
          className="inline-block align-middle pixel-art"
        />{' '}
        森の豆知識と出典
      </summary>
      {claims.map((c) => (
        <div className="mt-3" key={c.key}>
          <p className="note">
            {c.basis} · {c.scope.region}
          </p>
          <p>{c.text}</p>
          <p className="note">{c.limits}</p>
          {c.citations.map((ref) => {
            const s = sources[ref.sourceId]
            return (
              s && (
                <p className="note" key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                    {s.authors.join('・')}（{s.published}）『{s.title}』
                  </a>{' '}
                  {ref.locator}（{s.checked}確認）
                </p>
              )
            )
          })}
        </div>
      ))}
    </details>
  )
}
