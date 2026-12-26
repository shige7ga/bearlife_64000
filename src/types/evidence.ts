import type {
  CalendarDate,
  CaseId,
  EvidenceBasis,
  FindingId,
  NonEmptyList,
  RegionId,
  Sex,
  SourceId,
} from './common'

// 年だけ、年度だけ判明している資料に、存在しない月日を補わない。
export type ReportedDate = CalendarDate | `${number}-${number}` | `${number}` | `${number}年度`
export type ReportedPeriod =
  ReportedDate | { readonly from: ReportedDate; readonly to: ReportedDate } | '未確認' | '対象外'

export interface Source {
  readonly id: SourceId
  readonly type:
    '論文' | '学位論文' | '公的資料' | '研究機関の発表' | '施設の記録' | '報道' | 'その他'
  readonly title: string
  readonly authors: readonly string[]
  readonly published: ReportedDate | '未確認'
  readonly url: string
  readonly doi?: string
  readonly researchSummaryUrl?: string
  readonly edition?: string
  readonly checked: '本文' | '要旨' | '未確認'
  readonly checkedAt: CalendarDate | '未確認'
  readonly notes: string
}

export interface Citation {
  readonly sourceId: SourceId
  readonly locator?: string
}

type Missing = '未確認' | '対象外'

// 未確認と対象外は status で表し、観測値 0 と区別する。
type ReportedNumber = number | { readonly status: Missing }

export interface Measurement {
  readonly value: ReportedNumber | { readonly lower: number; readonly upper: number }
  readonly unit: string
  readonly denominator: ReportedNumber
  readonly denominatorLabel?: string
  readonly period: ReportedPeriod
  readonly method: string
  readonly sampleSize: ReportedNumber
  readonly interval?: {
    readonly kind: '信頼区間' | '信用区間' | '推定幅' | 'その他'
    readonly level?: number
    readonly lower: number
    readonly upper: number
  }
}

export interface Claim {
  readonly key: string
  readonly text: string
  readonly basis: EvidenceBasis
  readonly subjects: {
    readonly species: string
    readonly setting: '野生' | '飼育' | '両方' | Missing
    readonly sample: string
  }
  readonly scope: {
    readonly region: string
    readonly regionIds?: readonly RegionId[]
    readonly age: string
    readonly sex: Sex | '両性' | Missing
    readonly period: ReportedPeriod
  }
  readonly measure?: Measurement
  readonly citations: readonly Citation[]
  readonly limits: string
  readonly use: string
}

export interface Finding {
  readonly id: FindingId
  readonly theme: string
  readonly claims: NonEmptyList<Claim>
}

export interface ClaimRef {
  readonly findingId: FindingId
  readonly key: string
}

// 公開日・発行元・URLは各出典からたどる。ここには実際の発生時期を残す。
export interface Case {
  readonly id: CaseId
  readonly species: string
  readonly sourceIds: NonEmptyList<SourceId>
  readonly occurred: ReportedPeriod
  readonly place: string
  readonly regionIds?: readonly RegionId[]
  readonly summary: string
  readonly limits: string
}
