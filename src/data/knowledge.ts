import type { ClaimRef, Finding, Source } from '../types/evidence'
import type { EventId, SourceId } from '../types/common'

export const sources: Partial<Record<SourceId, Source>> = {
  S01: {
    id: 'S01',
    type: '公的資料',
    title: 'クマ類の出没対応マニュアル－改定版－',
    authors: ['環境省自然環境局'],
    published: '2021',
    url: 'https://www.env.go.jp/nature/choju/docs/docs5-4a/pdfs/chpt4.pdf',
    checked: '本文',
    checkedAt: '2026-12-12',
    notes: '第IV章のツキノワグマについての記述。',
  },
  S02: {
    id: 'S02',
    type: '論文',
    title: 'Demographic Parameters of Asian Black Bears in Central Japan',
    authors: ['Kahoko Tochigi ほか'],
    published: '2023',
    url: 'https://doi.org/10.3106/ms2022-0034',
    checked: '本文',
    checkedAt: '2026-12-12',
    notes: '図5。群馬の捕獲標本。',
  },
  S05: {
    id: 'S05',
    type: '論文',
    title: '長野県中央山地におけるニホンツキノワグマの食性',
    authors: ['高田靖司'],
    published: '1979',
    url: 'https://doi.org/10.11238/jmammsocjapan1952.8.40',
    checked: '要旨',
    checkedAt: '2026-12-12',
    notes: 'J-STAGE和文要旨。地域と年による違いがある。',
  },
}
const wild = { species: 'ニホンツキノワグマ', setting: '野生' } as const
export const findings: Finding[] = [
  {
    id: 'B01',
    theme: '冬の出産',
    claims: [
      {
        key: 'den',
        text: 'ツキノワグマは冬眠穴で子を産みます。',
        basis: '科学的事実',
        subjects: { ...wild, sample: '国内の生活史資料' },
        scope: { region: '日本', age: '繁殖齢', sex: 'メス', period: '対象外' },
        citations: [{ sourceId: 'S01', locator: '第IV章 pp.74–78' }],
        limits: '生まれる日や頭数には個体差があります。',
        use: '誕生',
      },
    ],
  },
  {
    id: 'B06',
    theme: '木の実と食生活',
    claims: [
      {
        key: 'oak',
        text: '長野県中央山地では、ミズナラの実が少なかった年と多かった年で、クマの食べ物に違いが見られました。',
        basis: '科学的事実',
        subjects: { ...wild, sample: '糞135個と採食痕' },
        scope: {
          region: '長野県中央山地',
          age: '未確認',
          sex: '未確認',
          period: { from: '1975', to: '1977' },
        },
        citations: [{ sourceId: 'S05', locator: '和文要旨' }],
        limits: 'この調査期間の結果です。個体の採食確率は分かりません。',
        use: '秋の採食',
      },
    ],
  },
  {
    id: 'B10',
    theme: '一度に生まれる子の数',
    claims: [
      {
        key: 'litter',
        text: '群馬で調べたメス36頭の胎盤痕から、一度の出産で生まれる子は平均1.58頭と推定されました。',
        basis: '研究上の推定',
        subjects: { ...wild, sample: '胎盤痕が確認された捕獲メス36頭' },
        scope: {
          region: '群馬',
          age: '2〜20歳',
          sex: 'メス',
          period: { from: '2009', to: '2019' },
        },
        citations: [{ sourceId: 'S02', locator: '図5' }],
        limits: '95%信頼区間は1.40〜1.76頭。この標本の推定値です。',
        use: '出産',
      },
    ],
  },
]
export const eventNotes: Partial<Record<EventId, ClaimRef>> = {
  E01: { findingId: 'B01', key: 'den' },
  E08: { findingId: 'B06', key: 'oak' },
  E09: { findingId: 'B06', key: 'oak' },
  E16: { findingId: 'B10', key: 'litter' },
}
export function sceneClaims(ids: readonly EventId[]) {
  const refs = ids.map((id) => eventNotes[id])
  return findings.flatMap((f) =>
    f.claims.filter(
      (c) =>
        refs.some((r) => r?.findingId === f.id && r.key === c.key) &&
        c.citations.length > 0 &&
        c.citations.every((ref) => {
          const s = sources[ref.sourceId]
          return s && s.checked !== '未確認'
        }),
    ),
  )
}
