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

const nearPeople = { ...active, single: true, nearVillage: true, hasAttractant: true } as const
const visit = { ...nearPeople, season: ['夏', '秋'] } as const
const poorMast = [
  { when: [{ season: ['秋'], mast: ['凶'] }], factor: 'P22.poorMastFactor' },
] as const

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
    id: 'E07',
    name: '熟した果実を探す',
    summary: '夏の森で熟した果実を見つけて食べる',
    category: '採食',
    routes: [
      { ...optional, key: 'fruit', weight: 'P21.E07', when: [{ ...active, season: ['夏'] }] },
    ],
    resolution: meal,
    findingIds: ['B05'],
    sourceIds: ['S06'],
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
    id: 'E17',
    name: '母を失う',
    summary: '母を失い、授乳と同行が終わる',
    category: '家族',
    repeat: '生涯一度',
    routes: [
      {
        ...optional,
        key: 'orphan',
        weight: 'P22.E17',
        when: [{ ...active, stage: ['母に依存する時期'], mother: ['同行中'] }],
      },
    ],
    resolution: {
      kind: '固定',
      key: 'lostMother',
      effects: [{ op: 'setMother', value: '死亡確認による喪失' }],
    },
    findingIds: ['B03'],
    sourceIds: ['S21'],
  },
  {
    ...common,
    id: 'E20',
    name: '畑や果樹に近づく',
    summary: '里で誘引物に近づいて食べる',
    category: '人との接点',
    routes: [
      {
        ...optional,
        key: 'approach',
        weight: 'P22.E20',
        when: [visit],
        unless: [{ returnVisit: true }],
        modifiers: poorMast,
      },
    ],
    resolution: { ...meal },
    findingIds: ['B13'],
    sourceIds: ['S20'],
  },
  {
    ...common,
    id: 'E22',
    name: '管理目的の捕獲',
    summary: '出没した個体が管理目的で捕獲される',
    category: '捕獲',
    routes: [{ key: 'managed', mode: '後続', trigger: '管理捕獲成立' }],
    resolution: { kind: '専用', handler: 'capture' },
    findingIds: ['B14'],
    sourceIds: ['S08'],
  },
  {
    ...common,
    id: 'E23',
    name: '錯誤捕獲',
    summary: '別の獣種を対象としたわなで捕獲される',
    category: '捕獲',
    routes: [
      {
        ...optional,
        key: 'bycatch',
        weight: 'P22.E23',
        when: [{ ...active, single: true, trappingArea: true }],
      },
    ],
    resolution: { kind: '専用', handler: 'capture' },
    findingIds: ['B14'],
    sourceIds: ['S08'],
  },
  {
    ...common,
    id: 'E24',
    name: '学習放獣',
    summary: '捕獲後に学習放獣される',
    category: '放獣',
    repeat: '契機ごと',
    routes: [{ key: 'release', mode: '後続', trigger: 'P30放獣決定' }],
    resolution: { kind: '専用', handler: 'release' },
    findingIds: ['B14'],
    sourceIds: ['S08'],
  },
  {
    ...common,
    id: 'E25',
    name: '放獣後の再出没',
    summary: '出没と放獣を経た個体が再び目撃される',
    category: '人との接点',
    routes: [
      {
        ...optional,
        key: 'returnVisit',
        weight: 'P22.E25',
        when: [{ ...visit, returnVisit: true }],
        modifiers: poorMast,
      },
    ],
    resolution: { kind: '固定', key: 'seenAgain', effects: [] },
    findingIds: ['B14'],
    sourceIds: ['S08'],
  },
  {
    ...common,
    id: 'E26',
    name: '保護先が見つかる',
    summary: '保護施設で治療を受ける',
    category: '保護',
    repeat: '復帰後',
    routes: [
      {
        ...optional,
        key: 'direct',
        weight: 'P22.E26',
        when: [{ ...active, eligibleForCare: true }],
      },
      { key: 'afterCapture', mode: '後続', trigger: 'P30保護決定' },
    ],
    resolution: { kind: '専用', handler: 'admit' },
    findingIds: ['B03', 'B15'],
    sourceIds: ['S21', 'S18'],
  },
  {
    ...common,
    id: 'E27',
    name: '園で暮らす',
    summary: '入園と、飼育下の日々を記録する',
    category: '飼育',
    routes: [
      { key: 'arrival', mode: '必須', trigger: '入園初季' },
      {
        ...optional,
        key: 'daily',
        weight: 'P23.E27',
        when: [{ life: ['園'], firstZooSeason: false }],
      },
    ],
    resolution: { kind: '固定', key: 'care', effects: [] },
    findingIds: ['B12', 'B15'],
    sourceIds: ['S11'],
  },
  {
    ...common,
    id: 'E28',
    name: '顔を覚えられる',
    summary: '来園者の中に、このクマを覚えて通う人が現れる',
    summaryBasis: '創作',
    category: '飼育',
    repeat: '生涯一度',
    routes: [
      { ...optional, key: 'known', weight: 'P23.E28', when: [{ life: ['園'], displayed: true }] },
    ],
    resolution: { kind: '固定', key: 'known', effects: [] },
    findingIds: ['B15'],
    sourceIds: ['S11'],
  },
  {
    ...common,
    id: 'E30',
    name: '人為的な死亡',
    summary: '捕獲後の処遇で一生を終える',
    category: '終了',
    repeat: '生涯一度',
    exclusiveGroup: 'ending',
    routes: [{ key: 'end', mode: '終了', trigger: 'P30人為死決定' }],
    resolution: { kind: '専用', handler: 'finish' },
    findingIds: ['B14'],
    sourceIds: ['S08'],
  },
  {
    ...common,
    id: 'E31',
    name: '誘引物を片付ける',
    summary: '人が当年度の誘引物を片付ける',
    category: '人との接点',
    repeat: '年度ごと',
    routes: [
      {
        ...optional,
        key: 'remove',
        weight: 'P22.E31',
        when: [{ ...nearPeople, season: ['春', '夏'] }],
      },
    ],
    resolution: { kind: '固定', key: 'removed', effects: [{ op: 'setAttractant', value: false }] },
    findingIds: ['B13'],
    sourceIds: ['S20'],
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
        when: [active],
      },
      {
        ...optional,
        key: 'zooInjury',
        weight: 'P22.E32',
        when: [{ life: ['園'], firstZooSeason: false }],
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
  enabledIds: [
    'E05',
    'E06',
    'E07',
    'E08',
    'E09',
    'E14',
    'E17',
    'E20',
    'E22',
    'E23',
    'E24',
    'E25',
    'E26',
    'E27',
    'E28',
    'E30',
    'E31',
    'E32',
  ],
  parameters: trialEventParameters,
} as const
