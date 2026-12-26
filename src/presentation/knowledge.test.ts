import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KnowledgeNote } from '../components/KnowledgeNote'
import { trialEvents } from '../data/events'
import { milestoneNames } from '../data/stories'
import { createLifeRun, simulateLife } from '../simulation/lifeSimulation'
import type { EventOccurrence } from '../types/record'
import { claimId, isSourceUrl, knowledgeCatalog, sceneClaims } from './knowledge'
import { prepareReading } from './presentation'

const run = createLifeRun('42')
const life = simulateLife(run)
const winter = life.seasons[0].steps.find(
  (step): step is EventOccurrence => step.kind === 'イベント',
)!
function event(
  eventId: EventOccurrence['eventId'],
  key = 'event',
  routeKey = 'end',
): EventOccurrence {
  return { ...winter, eventId, result: { key }, routeKey }
}

describe('生態解説と出典', () => {
  it('知見・事例・出典のIDとイベントからの参照が整合する', () => {
    const { findings, sources, cases, eventNotes, eventCases } = knowledgeCatalog
    const refs = findings.flatMap((f) =>
      f.claims.map((c) => claimId({ findingId: f.id, key: c.key })),
    )
    const sourceList = Object.values(sources).filter((source) => source !== undefined)
    expect(new Set(findings.map((f) => f.id)).size).toBe(findings.length)
    expect(new Set(refs).size).toBe(refs.length)
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length)
    expect(new Set(sourceList.map((s) => s.id)).size).toBe(sourceList.length)
    for (const [id, source] of Object.entries(sources)) {
      if (!source) throw new Error(`出典 ${id} がありません`)
      expect(source.id).toBe(id)
      expect(isSourceUrl(source.url)).toBe(true)
    }
    const registered = new Set([
      ...Object.keys(milestoneNames),
      ...trialEvents.map((e) => e.id),
      'E29',
    ])
    for (const id of [...Object.keys(eventNotes), ...Object.keys(eventCases)])
      expect(registered.has(id)).toBe(true)
    for (const ref of Object.values(eventNotes).flatMap((refs) => refs ?? []))
      expect(refs).toContain(claimId(ref))
    for (const id of Object.values(eventCases).flat())
      expect(cases.some((c) => c.id === id)).toBe(true)
    for (const id of [
      ...findings.flatMap((f) =>
        f.claims.flatMap((c) => c.citations.map((citation) => citation.sourceId)),
      ),
      ...cases.flatMap((c) => c.sourceIds),
    ])
      expect(sources[id]?.checked).toMatch(/本文|要旨/)
  })

  it('複数の主張を返し、同じ主張と出典は同一場面で一度だけ返す', () => {
    const notes = sceneClaims([event('E08'), event('E09'), event('E10'), event('E18')], life)
    expect(notes.claims.map((note) => note.id)).toEqual(['B06/oak', 'B08/winter', 'B07/reserve'])
    expect(notes.sources.map((item) => item.source.id)).toEqual(['S05', 'S01', 'S25'])
  })

  it('安全上限や異なる経路では寿命・死亡の研究を表示しない', () => {
    expect(sceneClaims([event('E19', 'limit')], life)).toMatchObject({
      claims: [],
      assumptions: ['P34'],
    })
    expect(sceneClaims([event('E19', 'death', 'other')], life).claims).toEqual([])
    expect(
      sceneClaims([event('E19', 'death')], life).claims.map((item) => item.claim.basis),
    ).toEqual(['研究上の推定', '研究上の推定'])
    expect(sceneClaims([event('E30')], life).claims).toEqual([])
  })

  it('資料が未確認、欠落、危険なURL、対象種・適用地域違いの場合は選ばない', () => {
    const source = knowledgeCatalog.sources.S01!
    for (const S01 of [
      undefined,
      { ...source, checked: '未確認' as const },
      { ...source, url: 'javascript:alert(1)' },
    ]) {
      const catalog = { ...knowledgeCatalog, sources: { ...knowledgeCatalog.sources, S01 } }
      expect(sceneClaims([winter], life, undefined, catalog).claims).toEqual([])
    }
    expect(sceneClaims([winter], life, 'エゾヒグマ').claims).toEqual([])
    const birth = knowledgeCatalog.findings.find((item) => item.id === 'B01')!
    const catalog = {
      ...knowledgeCatalog,
      findings: [
        {
          ...birth,
          claims: [
            { ...birth.claims[0], scope: { ...birth.claims[0].scope, regionIds: ['R-other'] } },
          ],
        },
      ],
    } satisfies typeof knowledgeCatalog
    expect(sceneClaims([winter], life, undefined, catalog).claims).toEqual([])
  })

  it('研究と実例の要旨に、それぞれの出典を結び付ける', () => {
    const knowledge = sceneClaims([event('E16'), event('E29')], life)
    const html = renderToStaticMarkup(createElement(KnowledgeNote, { knowledge }))
    for (const label of [
      '科学的事実',
      '研究上の推定',
      '実際に報告されたクマの事例',
      'この人生とは別に報告された事例',
      '2011-02',
      '2011-06-03',
      '1.4〜1.76',
      '10.3106/ms2022-0034',
      '研究機関の発表（概要）',
      'target="_blank"',
      'rel="noopener noreferrer"',
    ])
      expect(html).toContain(label)
    expect(html).not.toMatch(/ゲーム上の仮定|B\d{2}\/|[>（ ·]S\d{2}[<） ·]|C-shikoku-camera/)
    const summaries = [
      ...html.matchAll(
        /<summary>([^<]*)(?:<span[^>]*>[^<]*<\/span>)?<\/summary><ul aria-label="この説明の出典"[^>]*>(.*?)<\/ul>/g,
      ),
    ]
    const blocks = [
      ...knowledge.claims.map(({ claim }) => ({
        text: claim.text,
        sourceIds: claim.citations.map(({ sourceId }) => sourceId),
      })),
      ...knowledge.examples.map((example) => ({
        text: example.summary,
        sourceIds: example.sourceIds,
      })),
    ]
    expect(summaries.map(([, summary]) => summary)).toEqual(blocks.map(({ text }) => text))
    blocks.forEach(({ sourceIds }, index) => {
      expect(summaries[index][2].match(/href="[^"]+"/g)).toEqual(
        sourceIds.flatMap((id) => {
          const source = knowledgeCatalog.sources[id]!
          return [source.url, source.researchSummaryUrl]
            .filter(Boolean)
            .map((url) => `href="${url}"`)
        }),
      )
    })
    expect(
      renderToStaticMarkup(
        createElement(KnowledgeNote, { knowledge: sceneClaims([event('E21')], life) }),
      ),
    ).toBe('')
  })

  it('豆知識全体と個々の要旨を折りたたみ、要旨の下に詳細を置く', () => {
    const knowledge = sceneClaims([event('E01')], life)
    const html = renderToStaticMarkup(createElement(KnowledgeNote, { knowledge }))
    expect(html).toMatch(/<details><summary>.*?森の豆知識<\/summary>/)
    expect(html).toContain('<summary>ツキノワグマは冬眠穴で子を産みます。')
    expect(html.match(/<details\b[^>]*>/g)).toHaveLength(2)
    expect(html).not.toMatch(/<details\b[^>]*\sopen(?:[=\s>])/)
    expect(html).not.toContain('研究・出典を詳しく見る')
    let previous = -1
    for (const text of [
      'ツキノワグマは冬眠穴で子を産みます。',
      'クマ類の出没対応マニュアル－改定版－',
      '環境省自然環境局（2021）',
      '第IV章 pp.74–78',
      '対象 ニホンツキノワグマ（野生） · 日本',
      '標本・資料 国内の生活史資料',
      '生まれる日や頭数には個体差があります。',
    ]) {
      const position = html.indexOf(text)
      expect(position, text).toBeGreaterThan(previous)
      previous = position
    }

    const review = renderToStaticMarkup(createElement(KnowledgeNote, { knowledge, review: true }))
    expect(review).toContain('<details>')
    expect(review).toContain('この人生の生態と出典')
    expect(review).toContain('生まれる日や頭数には個体差があります。')
  })

  it('E07は確認済みの西中国山地の知見とゲーム上の採食加点を分けて示す', () => {
    const knowledge = sceneClaims([event('E07', 'eat', 'fruit')], life)
    expect(knowledge).toMatchObject({
      claims: [
        { id: 'B05/plants', claim: { basis: '科学的事実', scope: { region: '西中国山地' } } },
      ],
      assumptions: ['P17'],
      sources: [{ source: { id: 'S06', checked: '要旨' } }],
    })
  })

  it('同じ人生から同じ場面と生態解説を準備できる', () => {
    const snapshot = structuredClone(life)
    const reading = prepareReading(life)
    expect(prepareReading(life)).toEqual(reading)
    expect(life).toEqual(snapshot)
    expect(simulateLife(run)).toEqual(snapshot)
  })
})
