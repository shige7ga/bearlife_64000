import type { FacilityId, ForestId, Sex } from './common'

export interface Profile {
  readonly sex: Sex
  readonly birthForestId: ForestId
  /** 自分を含む出生時の同腹数 */
  readonly litterSize: number
}

export type Location =
  | { readonly kind: '野生'; readonly forestId: ForestId }
  | {
      readonly kind: '保護'
      readonly facilityId: FacilityId
      readonly enteredAt: number
      readonly returnForestId: ForestId
    }
  | { readonly kind: '園'; readonly facilityId: FacilityId; readonly enteredAt: number }

export type LifeState = Location['kind']

// 捕獲は同じ季節内に解決し、次の季節に持ち越さない。
export interface CapturedLocation {
  readonly kind: '捕獲中'
  readonly reason: '管理目的' | '錯誤捕獲'
  readonly forestId: ForestId
}

export type NextMove =
  | { readonly kind: '野生'; readonly forestId: ForestId }
  | { readonly kind: '園'; readonly facilityId: FacilityId }

export type MotherRelation = '同行中' | '通常の子別れ済み' | '死亡確認による喪失'
export type Settlement = '未判定' | '遠くに定着' | '近くに定着'

// 各時点は誕生からの経過季節数。交尾の経験自体は雌雄ともに履歴に残す。
export type Reproduction =
  | { readonly kind: '平常' }
  | { readonly kind: '着床待ち'; readonly matedAt: number }
  | { readonly kind: '妊娠'; readonly implantedAt: number }
  | {
      readonly kind: '育児'
      readonly bornAt: number
      readonly bornCount: number
      readonly livingCount: number
    }

export interface BearState {
  /** 年齢・季節を求める基準 */
  readonly t: number
  readonly nutrition: number
  readonly health: number
  readonly location: Location
  readonly mother: MotherRelation
  readonly settlement: Settlement
  readonly reproduction: Reproduction
  readonly moveNext?: NextMove
}
