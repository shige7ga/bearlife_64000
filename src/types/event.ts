import type {
  Activity,
  AtLeastOne,
  CaseId,
  EventId,
  EvidenceBasis,
  FindingId,
  GrowthStage,
  NonEmptyList,
  ParameterRef,
  RegionId,
  ResultKey,
  RouteKey,
  Season,
  Sex,
  SourceId,
} from './common'
import type { LifeState, MotherRelation, Reproduction, Settlement } from './bear'
import type { AnnualEnvironment } from './environment'
import type { EventWeightRef } from './parameter'

export type EventCategory =
  | '誕生'
  | '家族'
  | '採食'
  | '冬眠'
  | '成長'
  | '移動'
  | '繁殖'
  | '人との接点'
  | '捕獲'
  | '放獣'
  | '保護'
  | '飼育'
  | '傷病'
  | '研究'
  | '終了'

type Boundary = number | ParameterRef

// gte は以上、lt は未満。片側だけでも指定できる。
export type NumericRange = AtLeastOne<{
  readonly gte?: Boundary
  readonly lt?: Boundary
}>

export interface HistoryCondition {
  readonly eventId: EventId
  readonly result?: ResultKey
  readonly count?: NumericRange
  readonly elapsed?: NumericRange
}

// 同じ条件内の各項目はAND、列挙値の候補はOR。省略した項目は制約なし。
export interface EventConditionFields {
  readonly age?: NumericRange
  readonly stage?: NonEmptyList<GrowthStage>
  readonly sex?: NonEmptyList<Sex>
  readonly season?: NonEmptyList<Season>
  readonly life?: NonEmptyList<LifeState>
  readonly activity?: NonEmptyList<Activity>
  readonly nutrition?: NumericRange
  readonly health?: NumericRange
  readonly mother?: NonEmptyList<MotherRelation>
  readonly reproduction?: NonEmptyList<Reproduction['kind']>
  readonly settlement?: NonEmptyList<Settlement>
  readonly food?: NonEmptyList<AnnualEnvironment['food']>
  readonly mast?: NonEmptyList<AnnualEnvironment['mast']>
  readonly winter?: NonEmptyList<AnnualEnvironment['winter']>
  readonly nearVillage?: boolean
  readonly trappingArea?: boolean
  readonly hasAttractant?: boolean
  readonly history?: NonEmptyList<HistoryCondition>
  readonly zooSeasons?: NumericRange
  readonly firstZooSeason?: boolean
  readonly displayed?: boolean
  readonly single?: boolean
  readonly eligibleForCare?: boolean
  readonly returnVisit?: boolean
}

// when 自体は省略可。指定した場合、空の条件 {} は誤記として扱う。
export type EventCondition = AtLeastOne<EventConditionFields>
export type ConditionResult = '成立' | '不成立' | '不明'

export interface Conditions<T = EventCondition> {
  /** いずれかが成立すれば許可 */
  readonly when?: NonEmptyList<T>
  /** いずれかが成立すれば除外 */
  readonly unless?: NonEmptyList<T>
}

export interface WeightModifier {
  readonly when: NonEmptyList<EventCondition>
  readonly factor: ParameterRef
}

export type RequiredTrigger =
  | '初期生成完了'
  | 'E01直後'
  | '授乳期'
  | '春の出穴'
  | '冬の入穴'
  | '独り立ち'
  | '遠方定着'
  | '近隣定着'
  | '入園初季'

export type FollowUpTrigger =
  | 'P25着床成立'
  | 'P26出産成立'
  | '越冬前の蓄え不足'
  | '管理捕獲成立'
  | 'P30放獣決定'
  | 'P30保護決定'

export type EndingTrigger = 'E30以外の終了確定' | 'P30人為死決定'

type OptionalRoute = {
  readonly mode: '任意'
  readonly trigger: '任意枠'
  readonly weight: EventWeightRef
  readonly modifiers?: NonEmptyList<WeightModifier>
}

type UnweightedRoute = {
  readonly weight?: never
  readonly modifiers?: never
} & (
  | { readonly mode: '必須'; readonly trigger: RequiredTrigger }
  | { readonly mode: '後続'; readonly trigger: FollowUpTrigger }
  | { readonly mode: '終了'; readonly trigger: EndingTrigger }
)

export type EventRoute = Conditions & { readonly key: RouteKey } & (OptionalRoute | UnweightedRoute)
export type EventMode = EventRoute['mode']

export type EventEffect =
  | { readonly op: 'addNutrition' | 'addHealth'; readonly ref: ParameterRef }
  | { readonly op: 'setMother'; readonly value: MotherRelation }
  | { readonly op: 'setAttractant'; readonly value: boolean }

export interface Outcome {
  readonly key: ResultKey
  readonly effects: readonly EventEffect[]
}

export type EventHandler =
  'settle' | 'mate' | 'implant' | 'birth' | 'visit' | 'capture' | 'release' | 'admit' | 'finish'

export type EventResolution =
  | ({ readonly kind: '固定' } & Outcome)
  | {
      readonly kind: '選択'
      readonly weights: ParameterRef
      readonly options: NonEmptyList<Outcome>
    }
  | { readonly kind: '専用'; readonly handler: EventHandler }

export type RepeatRule = '生涯一度' | '再発可' | '契機ごと' | '年度ごと' | '復帰後'

interface EventInfo {
  readonly id: EventId
  readonly name: string
  readonly summary: string
  readonly summaryBasis?: EvidenceBasis
  readonly category: EventCategory
  readonly scope: '共通' | NonEmptyList<RegionId>
  /** ゲーム内の経過季節数。開始を含み終了を含まない。 */
  readonly window?: { readonly startT: number; readonly endT: number }
  readonly exclusiveGroup?: string
  readonly findingIds: readonly FindingId[]
  readonly sourceIds: readonly SourceId[]
  readonly caseIds?: readonly CaseId[]
  /** 資料がない理由や廃止の経緯を残す。 */
  readonly notes?: string
}

// 経路が未定の地域拡張・廃止データだけは、空の配列でIDと題材を残せる。
export type EventDefinition = EventInfo &
  (
    | {
        readonly status: 'MVP候補' | '地域拡張' | '廃止'
        readonly repeat: RepeatRule
        readonly routes: NonEmptyList<EventRoute>
        readonly resolution: EventResolution
      }
    | {
        readonly status: '地域拡張' | '廃止'
        readonly repeat: RepeatRule | '未決定'
        readonly routes: readonly []
        readonly resolution?: never
      }
  )
