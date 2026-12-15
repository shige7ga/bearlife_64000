// tsc 専用の例。アプリからは読み込まず、数値をゲームの初期設定にも使わない。
import type { BearState, CapturedLocation, Location, Profile, Reproduction } from '../types/bear'
import type { EventId, Season } from '../types/common'
import type { EventCondition, EventDefinition, EventRoute } from '../types/event'
import type { Finding, Source } from '../types/evidence'
import type { LifeEnding, LifeRecord, StepSnapshot } from '../types/record'
import type { StoryText } from '../types/story'

export const profile = {
  sex: 'メス',
  birthForestId: 'F-origin',
  litterSize: 2,
} satisfies Profile

export const locations = [
  { kind: '野生', forestId: 'F-origin' },
  { kind: '保護', facilityId: 'A-care', enteredAt: 1, returnForestId: 'F-origin' },
  { kind: '園', facilityId: 'A-zoo', enteredAt: 8 },
] satisfies readonly Location[]

// docs/event-data-design.md から、結果の選択・複数経路・終了・下書きの例を抜粋。
export const events = [
  {
    id: 'E09',
    name: '実りの少ない林',
    summary: '凶作の秋に別の食料を探す',
    category: '採食',
    status: 'MVP候補',
    scope: '共通',
    repeat: '再発可',
    routes: [
      {
        key: 'search',
        mode: '任意',
        trigger: '任意枠',
        weight: 'P21.E09',
        when: [{ season: ['秋'], life: ['野生'], activity: ['活動'], mast: ['凶'] }],
      },
    ],
    resolution: {
      kind: '選択',
      weights: 'P17.search',
      options: [
        { key: 'alternative', effects: [{ op: 'addNutrition', ref: 'P17.alternativeGain' }] },
        { key: 'explore', effects: [{ op: 'addNutrition', ref: 'P17.exploreGain' }] },
      ],
    },
    findingIds: ['B06'],
    sourceIds: ['S01', 'S05'],
  },
  {
    id: 'E26',
    name: '保護先が見つかる',
    summary: '施設での保護と治療に移る',
    category: '保護',
    status: 'MVP候補',
    scope: '共通',
    repeat: '復帰後',
    routes: [
      {
        key: 'direct',
        mode: '任意',
        trigger: '任意枠',
        weight: 'P22.E26',
        when: [{ life: ['野生'], activity: ['活動'], eligibleForCare: true }],
      },
      { key: 'afterCapture', mode: '後続', trigger: 'P30保護決定' },
    ],
    resolution: { kind: '専用', handler: 'admit' },
    findingIds: ['B03', 'B15'],
    sourceIds: ['S10', 'S18'],
  },
  {
    id: 'E27',
    name: '園で暮らす',
    summary: '入園または日々のケアを記録する',
    category: '飼育',
    status: 'MVP候補',
    scope: '共通',
    repeat: '再発可',
    routes: [
      { key: 'arrival', mode: '必須', trigger: '入園初季' },
      {
        key: 'daily',
        mode: '任意',
        trigger: '任意枠',
        weight: 'P23.E27',
        when: [{ life: ['園'], firstZooSeason: false }],
      },
    ],
    resolution: { kind: '固定', key: 'care', effects: [] },
    findingIds: ['B12', 'B15'],
    sourceIds: ['S11'],
  },
  {
    id: 'E19',
    name: '最後の季節',
    summary: '人為死の専用経路以外で人生を閉じる',
    category: '終了',
    status: 'MVP候補',
    scope: '共通',
    repeat: '生涯一度',
    exclusiveGroup: 'lifeEnd',
    routes: [{ key: 'end', mode: '終了', trigger: 'E30以外の終了確定' }],
    resolution: { kind: '専用', handler: 'finish' },
    findingIds: ['B11', 'B12'],
    sourceIds: ['S01', 'S02', 'S11'],
  },
  {
    id: 'E21',
    name: '住宅街の川を渡る',
    summary: '水辺と市街地が接する場所で目撃される題材',
    category: '人との接点',
    status: '地域拡張',
    scope: ['R-maebashi'],
    repeat: '未決定',
    routes: [],
    caseIds: ['C-maebashi-river'],
    findingIds: ['B13'],
    sourceIds: ['S17'],
  },
] satisfies readonly EventDefinition[]

export const stories = [
  {
    id: 'T-E09-D01',
    eventId: 'E09',
    kind: '描写',
    speaker: '語り手',
    text: '落ち葉をかき分けた先に、別の実が残っていた。',
    order: 1,
    basis: '創作',
    when: [{ result: ['alternative'] }],
    pair: 'found',
  },
  {
    id: 'T-E09-L01',
    eventId: 'E09',
    kind: 'セリフ',
    speaker: '主人公',
    text: 'ここにも、ひとつ。',
    order: 1,
    basis: '創作',
    when: [{ result: ['alternative'] }],
    pair: 'found',
  },
] satisfies readonly StoryText[]

// docs/data-sources.md の S05 と docs/ecology-research.md の B06 から抜粋。
export const source = {
  id: 'S05',
  type: '論文',
  authors: ['高田靖司'],
  title: '長野県中央山地におけるニホンツキノワグマの食性',
  published: '1979',
  url: 'https://doi.org/10.11238/jmammsocjapan1952.8.40',
  checked: '要旨',
  checkedAt: '2026-12-12',
  notes: 'J-STAGEの和文要旨で確認',
} satisfies Source

export const finding = {
  id: 'B06',
  theme: '秋と豊凶',
  claims: [
    {
      key: 'oakUse',
      text: 'ミズナラの利用に年による違いがあった。',
      basis: '科学的事実',
      subjects: { species: 'ニホンツキノワグマ', setting: '野生', sample: '糞と採食痕' },
      scope: {
        region: '長野県中央山地',
        age: '未確認',
        sex: '未確認',
        period: { from: '1975-08', to: '1977-12' },
      },
      citations: [{ sourceId: source.id, locator: '和文要旨' }],
      limits: '全国の結実周期を示すものではない。',
      use: '秋の採食の背景',
    },
  ],
} satisfies Finding

const recordKey = { t: 3, order: 1 }
export const endings = [
  { kind: '死亡', recordKey, cause: '死因不詳' },
  { kind: '安全上限', recordKey },
] satisfies readonly LifeEnding[]

// 捕獲は季節の処理途中に限って表せる。
export const captured = {
  kind: '捕獲中',
  reason: '錯誤捕獲',
  forestId: 'F-origin',
} satisfies StepSnapshot['location']

// 下の例を誤って許可すると @ts-expect-error が未使用となり、型検査が失敗する。
type Check<Expected, Example extends Expected> = Example
type WithoutWeight = { key: 'daily'; mode: '任意'; trigger: '任意枠' }
type WeightedRequired = { key: 'arrival'; mode: '必須'; trigger: '入園初季'; weight: 'P23.E27' }
type LimitWithCause = { kind: '安全上限'; recordKey: typeof recordKey; cause: '自然死' }
type MissingEnding = Omit<LifeRecord, 'status' | 'ending'> & { status: '終了' }

export type RejectedExamples = [
  // @ts-expect-error 季節は春夏秋冬のみ
  Check<Season, '梅雨'>,
  // @ts-expect-error 出典IDはイベントIDに使えない
  Check<EventId, 'S05'>,
  // @ts-expect-error 人気は恒久的な所在地ではない
  Check<Location, { kind: '人気者' }>,
  // @ts-expect-error 捕獲中のまま次の季節に進めない
  Check<BearState['location'], CapturedLocation>,
  // @ts-expect-error 保護先からの復帰先が必要
  Check<Location, { kind: '保護'; facilityId: 'A-care'; enteredAt: 1 }>,
  // @ts-expect-error 任意経路には重みが必要
  Check<EventRoute, WithoutWeight>,
  // @ts-expect-error 必須経路には任意枠の重みを指定できない
  Check<EventRoute, WeightedRequired>,
  // @ts-expect-error 捕獲確率の設定は任意枠の重みに使えない
  Check<EventRoute, WithoutWeight & { weight: 'P28.captureChance' }>,
  // @ts-expect-error 条件の省略は許すが、指定する場合は一つ以上の項目が必要
  Check<EventCondition, Record<string, never>>,
  // @ts-expect-error 育児には子の出生頭数と生存頭数が必要
  Check<Reproduction, { kind: '育児'; bornAt: 1 }>,
  // @ts-expect-error 終了した人生には終了情報が必要
  Check<LifeRecord, MissingEnding>,
  // @ts-expect-error 死亡には死因が必要
  Check<LifeEnding, { kind: '死亡'; recordKey: typeof recordKey }>,
  // @ts-expect-error 安全上限には死因を指定しない
  Check<LifeEnding, LimitWithCause>,
]
