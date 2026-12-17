import type { CapturedLocation, BearState, Location, Profile } from './bear'
import type { DescriptionId, EventId, LineId, ResultKey, RouteKey } from './common'
import type { AnnualEnvironment, Forest, ForestAttractants } from './environment'
import type { RunSpec } from './run'

export type Phase =
  '開始' | '節目' | '季節更新' | '任意枠' | '後続' | '生存判定' | '移動予約' | '終了'

// t は親の SeasonRecord にだけ置く。誕生した冬には前年度の環境が存在しない。
export interface SeasonSnapshot extends Omit<BearState, 't'> {
  readonly annual?: AnnualEnvironment
  readonly attractants?: ForestAttractants
}

export interface StepSnapshot extends Omit<SeasonSnapshot, 'location'> {
  readonly location: Location | CapturedLocation
  readonly phase: Phase
}

export interface RecordKey {
  readonly t: number
  readonly order: number
}

interface Step {
  readonly order: number
  readonly before: StepSnapshot
  readonly after: StepSnapshot
}

export interface EventOccurrence extends Step {
  readonly kind: 'イベント'
  readonly eventId: EventId
  readonly routeKey: RouteKey
  readonly result: {
    readonly key: ResultKey
    readonly details?: Readonly<Record<string, string | number | boolean>>
  }
  /** 同じ季節内でこの処理を発生させた記録の順番 */
  readonly parentOrder?: number
}

export interface InternalStep extends Step {
  readonly kind: '内部処理'
  readonly action:
    '季節更新' | '環境更新' | '家族の変化' | '繁殖判定' | '生存判定' | '移動予約' | '移動'
  /** E番号を持たない繁殖の経過。子別れした頭数はbeforeのlivingCountに残る。 */
  readonly reproductionResult?:
    '着床不成立' | '出産不成立' | '喪失なし' | '一部喪失' | '全頭喪失' | '子別れ'
}

export interface SeasonRecord {
  readonly t: number
  readonly start: SeasonSnapshot
  readonly steps: readonly (EventOccurrence | InternalStep)[]
  readonly finish: SeasonSnapshot
  readonly optionalSlot: '対象外' | '候補なし' | '静かな季節' | 'イベント選択'
  readonly survival: '生存' | '死亡' | '上限で判定なし'
}

export type DeathCause = '自然死' | '栄養枯渇' | '傷病' | '事故' | '人為死' | '死因不詳'

export type LifeEnding =
  | { readonly kind: '死亡'; readonly recordKey: RecordKey; readonly cause: DeathCause }
  | { readonly kind: '安全上限'; readonly recordKey: RecordKey; readonly cause?: never }

interface LifeHistory {
  readonly run: RunSpec
  readonly profile: Profile
  /** 分散後も出生した森を引けるように、この一生で生成した森を保持する。 */
  readonly forests: readonly Forest[]
  readonly seasons: readonly SeasonRecord[]
}

export type LifeRecord = LifeHistory &
  (
    | { readonly status: '進行中'; readonly ending?: never }
    | { readonly status: '終了'; readonly ending: LifeEnding }
  )

// 演出は内部の人生記録から分ける。再表示時は選択済みの記録を参照する。
export type StorySelection = { readonly recordKey: RecordKey } & (
  | { readonly fallback: false; readonly descriptionId: DescriptionId; readonly lineId: LineId }
  | { readonly fallback: true; readonly descriptionId?: never; readonly lineId?: never }
)

export interface LifeReview {
  readonly highlight: RecordKey
  readonly captures: number
  readonly releases: number
  readonly births: number
  readonly zooSeasons: number
  readonly becamePopular: boolean
}

export interface PresentationRecord {
  readonly selections: readonly StorySelection[]
  /** 1場面には同じ季節内の記録をまとめる。 */
  readonly scenes: readonly (readonly RecordKey[])[]
  readonly review: LifeReview
}
