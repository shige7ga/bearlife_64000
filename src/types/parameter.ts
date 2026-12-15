import type {
  CalendarDate,
  EvidenceBasis,
  EventId,
  FindingId,
  NonEmptyList,
  ParameterId,
  SourceId,
} from './common'

// 任意枠はイベント別の重みを参照する。P28.captureChance などの確率とは別。
export type EventWeightRef = `${'P21' | 'P22' | 'P23'}.${EventId}`

export interface Parameter {
  readonly id: ParameterId
  readonly name: string
  readonly purpose: string
  readonly entries: NonEmptyList<ParameterEntry>
}

interface EntryInfo {
  readonly key: string
  readonly appliesTo: string
  readonly rationale: string
  readonly basis: EvidenceBasis | '対象外'
  readonly findingIds: readonly FindingId[]
  readonly sourceIds: readonly SourceId[]
  readonly range?: { readonly min: number; readonly max: number }
}

type Decision<T> =
  | {
      readonly status: '確定'
      readonly value: T
      readonly candidate?: T
      readonly approvedAt?: CalendarDate
    }
  | { readonly status: '暫定' | '目標'; readonly candidate: T; readonly value?: never }
  | { readonly status: '未確定'; readonly candidate?: never; readonly value?: never }

export interface WeightedOption {
  readonly key: string
  readonly weight: number
}

type NumericSetting =
  | { readonly kind: '確率'; readonly unit: '0〜1' }
  | { readonly kind: '重み'; readonly unit: '相対値' }
  | { readonly kind: '倍率'; readonly unit: '倍' }
  | { readonly kind: '点数'; readonly unit: '点' }
  | { readonly kind: '確率補正'; readonly unit: 'ポイント' }
  | { readonly kind: '閾値' | '数量'; readonly unit: string }

export type ParameterEntry = EntryInfo &
  (
    | (NumericSetting & Decision<number>)
    | ({ readonly kind: '順序付き選択肢'; readonly unit: '相対値' } & Decision<
        NonEmptyList<WeightedOption>
      >)
    | ({ readonly kind: '設定'; readonly unit: '対象外' } & Decision<string | boolean>)
  )
