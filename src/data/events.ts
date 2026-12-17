import type { EventDefinition } from '../types/event'
import { trialEventParameters } from './eventParameters'

const optional = { mode: '任意', trigger: '任意枠' } as const
const active = { life: ['野生'], activity: ['活動'] } as const

// P17の栄養条件は後で加点するときに使う。採食そのものは制限しない。
const meal = {
  kind: '固定',
  key: 'eat',
  effects: [{ op: 'addNutrition', ref: 'P17.forageGain' }],
} as const

const common = {
  status: 'MVP候補',
  scope: '共通',
  repeat: '再発可',
  summaryBasis: 'ゲーム上の仮定',
} as const

export const trialEvents: readonly EventDefinition[] = [
  {
    ...common,
    id: 'E05',
    name: '新緑を食べる',
    summary: '春に若葉を食べる',
    category: '採食',
    routes: [
      { ...optional, key: 'leaves', weight: 'P21.E05', when: [{ ...active, season: ['春'] }] },
    ],
    resolution: meal,
    findingIds: ['B05'],
    sourceIds: ['S06'],
  },
  {
    ...common,
    id: 'E06',
    name: 'アリを探す',
    summary: '夏に昆虫を探して食べる',
    category: '採食',
    routes: [
      { ...optional, key: 'ants', weight: 'P21.E06', when: [{ ...active, season: ['夏'] }] },
    ],
    resolution: meal,
    findingIds: ['B05'],
    sourceIds: ['S05'],
  },
  {
    ...common,
    id: 'E08',
    name: 'ドングリの秋',
    summary: '秋に堅果を食べる',
    category: '採食',
    routes: [
      {
        ...optional,
        key: 'acorns',
        weight: 'P21.E08',
        when: [{ ...active, season: ['秋'], mast: ['並', '豊'] }],
      },
    ],
    resolution: meal,
    findingIds: ['B06'],
    sourceIds: ['S05', 'S06'],
  },
  {
    ...common,
    id: 'E09',
    name: '実りの少ない林',
    summary: '凶作の秋に別の食料を探す',
    category: '採食',
    routes: [
      {
        ...optional,
        key: 'search',
        weight: 'P21.E09',
        when: [{ ...active, season: ['秋'], mast: ['凶'] }],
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
    ...common,
    id: 'E14',
    name: '初夏の出会い',
    summary: '相手に出会い、交尾の成否を判定する',
    category: '繁殖',
    routes: [
      {
        ...optional,
        key: 'encounter',
        weight: 'P21.E14',
        when: [
          {
            ...active,
            season: ['夏'],
            stage: ['成獣期', '高齢期'],
            single: true,
            nutrition: { gte: 'P24.minCondition' },
            health: { gte: 'P24.minCondition' },
          },
        ],
      },
    ],
    resolution: { kind: '専用', handler: 'mate' },
    findingIds: ['B09'],
    sourceIds: ['S01'],
  },
  {
    ...common,
    id: 'E15',
    name: '晩秋の着床',
    summary: '秋の最後に着床が成立し、妊娠に移る',
    category: '繁殖',
    repeat: '年度ごと',
    routes: [
      {
        key: 'implant',
        mode: '後続',
        trigger: 'P25着床成立',
        when: [
          {
            sex: ['メス'],
            season: ['秋'],
            life: ['野生'],
            reproduction: ['着床待ち'],
            nutrition: { gte: 'P25.minNutrition' },
            health: { gte: 'P25.minHealth' },
          },
        ],
      },
    ],
    resolution: { kind: '専用', handler: 'implant' },
    findingIds: ['B07', 'B09'],
    sourceIds: ['S01', 'S07'],
  },
  {
    ...common,
    id: 'E16',
    name: '母として迎える冬',
    summary: '一腹の子を産み育児を始める',
    category: '繁殖',
    repeat: '契機ごと',
    routes: [
      {
        key: 'birth',
        mode: '後続',
        trigger: 'P26出産成立',
        when: [
          {
            sex: ['メス'],
            season: ['冬'],
            life: ['野生'],
            reproduction: ['妊娠'],
            nutrition: { gte: 'P26.minCondition' },
            health: { gte: 'P26.minCondition' },
          },
        ],
      },
    ],
    resolution: { kind: '専用', handler: 'birth' },
    findingIds: ['B09', 'B10'],
    sourceIds: ['S02', 'S19'],
  },
  {
    ...common,
    id: 'E32',
    name: '事故や傷病',
    summary: '活動中の野生や園で事故や傷病を経験する',
    category: '傷病',
    routes: [
      {
        ...optional,
        key: 'injury',
        weight: 'P22.E32',
        when: [active, { life: ['園'], firstZooSeason: false }],
      },
    ],
    resolution: {
      kind: '選択',
      weights: 'P18.injury',
      options: [
        { key: 'accident', effects: [{ op: 'addHealth', ref: 'P18.healthLoss' }] },
        { key: 'illness', effects: [{ op: 'addHealth', ref: 'P18.healthLoss' }] },
      ],
    },
    findingIds: ['B11', 'B15'],
    sourceIds: ['S11', 'S27'],
  },
]

// 定義を登録しただけでは有効にならない。結果の参照先は効果を実行する段階で扱う。
export const trialLottery = {
  events: trialEvents,
  enabledIds: ['E05', 'E06', 'E08', 'E09', 'E14', 'E32'],
  parameters: trialEventParameters,
} as const
