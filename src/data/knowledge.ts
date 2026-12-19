import type { Case, Claim, ClaimRef, Finding, Source } from '../types/evidence'
import type { CaseId, EventId, ResultKey, RouteKey, SourceId } from '../types/common'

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
    doi: '10.3106/ms2022-0034',
    notes: '繁殖と死亡は異なる調査対象から推定。',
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
    doi: '10.11238/jmammsocjapan1952.8.40',
    notes: 'J-STAGE和文要旨。地域と年による違いがある。',
  },
  S03: {
    id: 'S03',
    type: '論文',
    title: 'Timing and distance of natal dispersal in Asian black bears',
    authors: ['Kaede Takayama ほか'],
    published: '2023',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10075337/',
    doi: '10.1093/jmammal/gyac118',
    checked: '本文',
    checkedAt: '2026-12-19',
    notes: '群馬・栃木の出生地分散。',
  },
  S06: {
    id: 'S06',
    type: '論文',
    title: '西中国山地のツキノワグマの食性の特徴について',
    authors: ['大井徹', '中下留美子', '藤田昌弘', '菅井強司', '藤井猛'],
    published: '2012',
    url: 'https://doi.org/10.11238/mammalianscience.52.1',
    doi: '10.11238/mammalianscience.52.1',
    checked: '要旨',
    checkedAt: '2026-12-19',
    notes: 'ゲーム内の記述は今回照合した和文要旨の範囲。',
  },
  S15: {
    id: 'S15',
    type: '公的資料',
    title: '四国山地におけるツキノワグマ生息調査の結果について ～「はしっこプロジェクト2024」～',
    authors: ['環境省四国事務所'],
    published: '2025-06-12',
    url: 'https://chushikoku.env.go.jp/shikoku/topics_00075.html',
    checked: '本文',
    checkedAt: '2026-12-19',
    notes: 'カメラ調査の結果発表。',
  },
  S19: {
    id: 'S19',
    type: '施設の記録',
    title: '冬眠中のツキノワグマが出産しました',
    authors: ['上野動物園・東京動物園協会'],
    published: '2011-06-03',
    url: 'https://www.tokyo-zoo.net/topics/news/ueno/6159_18678_2011-06-03.html',
    checked: '本文',
    checkedAt: '2026-12-19',
    notes: '飼育個体での出産と授乳。',
  },
  S25: {
    id: 'S25',
    type: '研究機関の発表',
    title: 'クマのボディメンテナンス術 ～1年間の脂肪蓄積量の変動から見たツキノワグマの栄養戦略～',
    authors: ['東京農工大学・共同研究チーム'],
    published: '2026-01-05',
    url: 'https://www.tuat.ac.jp/outline/disclosure/pressrelease/2025/20260105_01.html',
    checked: '本文',
    checkedAt: '2026-12-19',
    notes: '研究チームの発表本文を参照。',
  },
}
export const mvpSpecies = 'ニホンツキノワグマ'
const wild = { species: mvpSpecies, setting: '野生' } as const
const domestic = { region: '日本', age: '対象外', sex: '両性', period: '対象外' } as const
const overview = (
  key: string,
  text: string,
  locator: string,
  limits: string,
  use: string,
): Claim => ({
  key,
  text,
  basis: '科学的事実',
  subjects: { ...wild, sample: '国内の生活史資料' },
  scope: domestic,
  citations: [{ sourceId: 'S01', locator }],
  limits,
  use,
})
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
        measure: {
          value: 1.58,
          unit: '頭',
          denominator: 36,
          denominatorLabel: '胎盤痕のあったメス',
          sampleSize: 36,
          period: { from: '2009', to: '2019' },
          method: '捕獲標本の子宮で胎盤痕を数え、産子数を推定',
          interval: { kind: '信頼区間', level: 95, lower: 1.4, upper: 1.76 },
        },
        limits:
          '群馬県で得た捕獲標本からの推定です。全国の平均値やゲーム内の出生確率には適用できません。',
        use: '出産',
      },
    ],
  },
  {
    id: 'B02',
    theme: '授乳・母との暮らし',
    claims: [
      overview(
        'family',
        '子グマは母と行動し、ニホンツキノワグマでは生まれてからおよそ1年半で子別れを迎えます。',
        '第IV章 pp.76–77、図4-1-2',
        '国内資料の目安で、個体差があります。',
        '母子同行・子別れ',
      ),
      {
        key: 'milk',
        text: '母グマは冬眠中に生まれた子に乳を与えます。上野動物園では、冬眠中に出産した母の授乳が確認されました。',
        basis: '科学的事実',
        subjects: { species: mvpSpecies, setting: '飼育', sample: '園で授乳を確認した母子1組' },
        scope: {
          region: '上野動物園（東京）',
          age: '新生児と母',
          sex: '未確認',
          period: '2011-02',
        },
        citations: [{ sourceId: 'S19', locator: 'タロコの出産と授乳の記録' }],
        limits: '園で確認した事例です。野生個体の授乳開始日や期間はこの記録からは分かりません。',
        use: '授乳',
      },
    ],
  },
  {
    id: 'B04',
    theme: '出生地からの分散',
    claims: [
      {
        key: 'dispersal',
        text: '群馬・栃木での調査では、オスの方がメスよりも生まれた場所から遠く離れて暮らす傾向が示されました。',
        basis: '研究上の推定',
        subjects: { ...wild, sample: '母子関係が推定できた3歳以上の子40頭（オス26・メス14）' },
        scope: {
          region: '群馬・栃木',
          age: '3歳以上',
          sex: '両性',
          period: { from: '2003', to: '2018' },
        },
        citations: [{ sourceId: 'S03', locator: 'Methods、Results、図2A・付録IV' }],
        limits:
          '母子の捕獲地点の直線距離からの推定です。実際に歩いた道のりや、普段使う行動圏の広さとは異なります。',
        use: '分散・定着',
      },
      overview(
        'range',
        'クマが日常的に使う範囲は一般にメスよりオスで広く、食べ物の分布などによっても変わります。',
        '第IV章 p.77「行動」',
        '場所や年による違いがあります。',
        '行動圏',
      ),
    ],
  },
  {
    id: 'B05',
    theme: '春夏の食べ物',
    claims: [
      {
        key: 'plants',
        text: '西中国山地の調査では、春は植物の葉や茎など、夏は果肉のある実が主な食物でした。',
        basis: '科学的事実',
        subjects: { ...wild, sample: '山中の糞と人里周辺の捕獲個体の胃内容物' },
        scope: {
          region: '西中国山地',
          age: '未確認',
          sex: '未確認',
          period: { from: '1998', to: '2010' },
        },
        citations: [{ sourceId: 'S06', locator: '和文要旨' }],
        limits: '調査地の試料に現れた傾向です。個体が何を選ぶかは場所や時期でも変わります。',
        use: '春の採食',
      },
      {
        key: 'ants',
        text: '長野県中央山地では、夏の糞や採食の跡から、アリなどの昆虫を食べていることが分かりました。',
        basis: '科学的事実',
        subjects: { ...wild, sample: '糞135個と採食痕' },
        scope: {
          region: '長野県中央山地',
          age: '未確認',
          sex: '未確認',
          period: { from: '1975', to: '1977' },
        },
        citations: [{ sourceId: 'S05', locator: '和文要旨' }],
        limits: '糞の数は個体数を表しません。食物は季節や地域で異なります。',
        use: '夏の採食',
      },
    ],
  },
  {
    id: 'B07',
    theme: '秋の蓄えと越冬',
    claims: [
      {
        key: 'reserve',
        text: '島根県で捕獲されたクマを季節ごとに比べると、脂肪は夏に少なく秋に増える傾向が見られました。',
        basis: '科学的事実',
        subjects: { ...wild, sample: '島根県の捕獲標本651頭' },
        scope: {
          region: '島根県',
          age: '未確認',
          sex: '未確認',
          period: { from: '2003', to: '2018' },
        },
        citations: [{ sourceId: 'S25', locator: '研究の内容、図1–2' }],
        limits: '部位別の脂肪を比較した研究です。同じ個体を1年間追った結果ではありません。',
        use: '冬眠前の蓄え',
      },
    ],
  },
  {
    id: 'B08',
    theme: '冬眠穴と季節',
    claims: [
      overview(
        'winter',
        '岩のすき間や木のうろを冬眠場所に使うことがあります。国内資料では初冬に入り、春に出るのが目安です。',
        '第IV章 p.76「冬眠」',
        '入る時期や出る時期は地域や個体で異なります。',
        '冬眠',
      ),
      overview(
        'spring',
        '子を産んだ母グマは、冬眠穴を出る時期が遅くなる傾向があります。',
        '第IV章 p.76「冬眠」',
        '時期の傾向であり、個体ごとの日付はこの資料から決められません。',
        '春の穴出',
      ),
    ],
  },
  {
    id: 'B09',
    theme: '繁殖と子育て',
    claims: [
      overview(
        'mating',
        '繁殖期は初夏です。普段は単独で暮らすクマも、この時期には一時的に行動を共にする場合があります。',
        '第IV章 pp.76–77、図4-1-2',
        '出会いや繁殖が起きる時期には個体差があります。',
        '初夏の出会い',
      ),
      overview(
        'implantation',
        '受精卵はすぐには子宮に着床せず、着床は晩秋になります。この間を遅延着床と呼びます。',
        '第IV章 pp.76–77、図4-1-2',
        '成長や繁殖の段階をまとめた国内資料です。',
        '着床',
      ),
      overview(
        'raising',
        '冬眠穴で生まれた子グマは、母と同じ穴で春を待ちます。',
        '第IV章 pp.76–77、図4-1-2',
        '子育ての経過は母子の状況によって異なります。',
        '出産・子育て',
      ),
    ],
  },
  {
    id: 'B11',
    theme: '生存と死亡原因',
    claims: [
      overview(
        'injury',
        '野生のクマでは、食べ物の不足や感染症、けがなどが生存に影響します。',
        '第IV章 p.75「寿命」',
        'この資料では事故や病気ごとの発生率は示されていません。',
        '事故・傷病',
      ),
      {
        key: 'mortality',
        text: '足尾・日光で追跡した1歳以上のメスでは、1年間の自然死亡率が10.8％と推定されました。',
        basis: '研究上の推定',
        subjects: { ...wild, sample: '学術捕獲されたメス43頭' },
        scope: {
          region: '足尾・日光山地',
          age: '1〜21歳',
          sex: 'メス',
          period: { from: '2003', to: '2021' },
        },
        measure: {
          value: 10.8,
          unit: '％（年間）',
          denominator: 43,
          denominatorLabel: '捕獲・再捕獲の分析対象',
          sampleSize: 43,
          period: { from: '2003', to: '2021' },
          method: '捕獲・再捕獲と死亡記録からモデルで推定',
          interval: { kind: '信頼区間', level: 95, lower: 6.4, upper: 17.4 },
        },
        citations: [{ sourceId: 'S02', locator: 'Mortality parameters、図6' }],
        limits:
          '調査したメスの年間推定です。全国や全性別の値、季節ごとの死亡率には置き換えられません。',
        use: '自然死亡の調査例',
      },
    ],
  },
  {
    id: 'B12',
    theme: '野生での寿命の目安',
    claims: [
      {
        ...overview(
          'lifespan',
          '環境省の資料では、捕獲個体の年齢構成から野生のツキノワグマの寿命を15〜20歳程度と見ています。',
          '第IV章 p.75「寿命」',
          '捕獲標本からの目安です。生まれた個体の平均余命や最高齢を示す値ではありません。',
          '寿命',
        ),
        basis: '研究上の推定',
        subjects: { ...wild, sample: '捕獲個体の年齢構成（複数資料）' },
      },
    ],
  },
]

interface EventNote extends ClaimRef {
  readonly route?: RouteKey
  readonly result?: ResultKey
  /** 対象の飼育記録を、野生の個体に適用せず比較例として示す。 */
  readonly comparison?: true
}
export const eventNotes: Partial<Record<EventId, readonly EventNote[]>> = {
  E01: [{ findingId: 'B01', key: 'den' }],
  E02: [{ findingId: 'B10', key: 'litter' }],
  E03: [{ findingId: 'B02', key: 'milk', comparison: true }],
  E04: [{ findingId: 'B08', key: 'spring' }],
  E05: [{ findingId: 'B05', key: 'plants' }],
  E06: [{ findingId: 'B05', key: 'ants' }],
  E08: [{ findingId: 'B06', key: 'oak' }],
  E09: [{ findingId: 'B06', key: 'oak' }],
  E10: [
    { findingId: 'B08', key: 'winter' },
    { findingId: 'B07', key: 'reserve' },
  ],
  E11: [{ findingId: 'B02', key: 'family' }],
  E12: [
    { findingId: 'B04', key: 'dispersal' },
    { findingId: 'B04', key: 'range' },
  ],
  E13: [
    { findingId: 'B04', key: 'dispersal' },
    { findingId: 'B04', key: 'range' },
  ],
  E14: [{ findingId: 'B09', key: 'mating' }],
  E15: [
    { findingId: 'B09', key: 'implantation' },
    { findingId: 'B07', key: 'reserve' },
  ],
  E16: [
    { findingId: 'B09', key: 'raising' },
    { findingId: 'B10', key: 'litter' },
  ],
  E18: [{ findingId: 'B07', key: 'reserve' }],
  E19: [
    { findingId: 'B11', key: 'mortality', route: 'end', result: 'death' },
    { findingId: 'B12', key: 'lifespan', route: 'end', result: 'death' },
  ],
  E32: [{ findingId: 'B11', key: 'injury' }],
}

export const cases: readonly Case[] = [
  {
    id: 'C-ueno-winter',
    species: mvpSpecies,
    sourceIds: ['S19'],
    occurred: '2011-02',
    place: '上野動物園（東京）',
    summary: '冬眠中のメス2頭が出産し、そのうちタロコと子の授乳が確認されました。',
    limits: '飼育個体の事例です。野生での出産数や授乳期間の目安には使えません。',
  },
  {
    id: 'C-shikoku-camera',
    species: mvpSpecies,
    sourceIds: ['S15'],
    occurred: { from: '2024-04', to: '2024-12' },
    place: '四国山地（徳島・高知）',
    summary: '自動撮影カメラによる生息調査で、ツキノワグマの親子が撮影されました。',
    limits: 'カメラに写らなかった個体や撮影範囲外の状況は把握できません。',
  },
]
export const eventCases: Partial<Record<EventId, readonly CaseId[]>> = {
  E16: ['C-ueno-winter'],
  E29: ['C-shikoku-camera'],
}

export const gameAssumptions = {
  P06: '栄養と健康は、このゲームで個体の状態を表す点数です。体脂肪率や診断結果とは別の指標です。',
  P12: '食料の多少や木の実の豊凶は、ゲーム内の森の環境として年度ごとに決まります。',
  P14: '季節と食料事情によって栄養点が変わります。点数の増減は実測された体重変化ではありません。',
  P18: '蓄え不足は栄養点で判定します。けがや病気による健康点の変化もゲーム用の設定です。',
  P24: '出会いと交尾の成立を別々に記録します。成立にはゲーム内の点数と抽選を使います。',
  P25: '着床は秋に別途判定します。交尾が成立した個体にも、着床しない場合があります。',
  P26: '冬に出産の成否を判定します。一度に生まれる頭数はゲームの抽選結果です。',
  P32: '年齢の段階に応じた季節ごとの死亡リスクを使います。研究にある年間死亡率とは別の設定です。',
  P34: '安全上限はシミュレーションを終了するための設定です。',
}
export const eventAssumptions: Partial<Record<EventId, readonly (keyof typeof gameAssumptions)[]>> =
  {
    E05: ['P14'],
    E06: ['P14'],
    E08: ['P12', 'P14'],
    E09: ['P12'],
    E10: ['P14'],
    E14: ['P24'],
    E15: ['P25'],
    E16: ['P26'],
    E18: ['P18'],
    E32: ['P18'],
  }
