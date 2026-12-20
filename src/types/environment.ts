import type {
  CalendarDate,
  FacilityId,
  FindingId,
  ForestId,
  RegionId,
  Season,
  SourceId,
} from './common'

export interface Region {
  readonly id: RegionId
  readonly name: string
  readonly kind: '架空' | '実在'
  readonly areaIds?: readonly `area-${string}`[]
  readonly prefectureIds?: readonly `pref-${string}`[]
  readonly populationIds?: readonly `population-${string}`[]
  readonly habitats: readonly string[]
  readonly foods: readonly { readonly season: Season; readonly items: readonly string[] }[]
  readonly findingIds: readonly FindingId[]
  readonly sourceIds: readonly SourceId[]
}

export interface RegionPolicy {
  readonly regionId: RegionId
  readonly scope: string
  readonly policy: string
  readonly sourceIds: readonly SourceId[]
  readonly validFrom?: CalendarDate
  readonly validTo?: CalendarDate
}

export interface Forest {
  readonly id: ForestId
  readonly kind: '森'
  readonly regionId: RegionId
  readonly nearVillage: boolean
  readonly trappingArea: boolean
}

export interface Facility {
  readonly id: FacilityId
  readonly name?: string
  readonly kind: '保護先' | '園'
  readonly regionId: RegionId
}

// 同じ春から翌冬までの値。満年齢が増える冬にも springT は変わらない。
export interface AnnualEnvironment {
  readonly regionId: RegionId
  readonly springT: number
  readonly food: '多' | '並' | '少'
  readonly mast: '豊' | '並' | '凶'
  readonly winter: '通常' | '厳しい'
}

export interface ForestAttractants {
  readonly forestId: ForestId
  readonly springT: number
  readonly hasAttractant: boolean
}
