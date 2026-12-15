// 末尾の1桁と、その前の整数で E01 のような番号を表す。採番と存在確認は台帳側で行う。
type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
type Serial = `${bigint}${Digit}`

export type EventId = `E${Serial}`
export type FindingId = `B${Serial}`
export type SourceId = `S${Serial}`
export type ParameterId = `P${Serial}`
export type ParameterRef = `${ParameterId}.${string}`
export type DescriptionId = `T-${EventId}-D${Serial}`
export type LineId = `T-${EventId}-L${Serial}`
export type StoryTextId = DescriptionId | LineId

export type RegionId = `R-${string}`
export type ForestId = `F-${string}`
export type FacilityId = `A-${string}`
export type CaseId = `C-${string}`
// 経路・結果のキーはイベント内で一意。別のイベントで同じキーを使える。
export type RouteKey = string
export type ResultKey = string

export type Sex = 'オス' | 'メス'
export type Season = '春' | '夏' | '秋' | '冬'
export type GrowthStage =
  '新生児期' | '母に依存する時期' | '独り立ち' | '若齢期' | '成獣期' | '高齢期'
export type Activity = '活動' | '冬眠' | '対象外'
export type EvidenceBasis = '科学的事実' | '研究上の推定' | 'ゲーム上の仮定' | '創作'

export type NonEmptyList<T> = readonly [T, ...T[]]

// 各キーを一つずつ必須にした型を作り、そのどれかに合えば「少なくとも一項目あり」とする。
export type AtLeastOne<T> = {
  [Key in keyof T]-?: T & Required<Pick<T, Key>>
}[keyof T]

export type CalendarDate = `${number}-${number}-${number}`
