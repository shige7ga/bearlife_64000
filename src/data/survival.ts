export interface SurvivalConfig {
  readonly basePercent: {
    readonly early: number
    readonly dependent: number
    readonly young: number
    readonly adult: number
    readonly senior: number
    readonly oldest: number
  }
  readonly oldestAge: number
  readonly lowBelow: number
  readonly nutritionPoints: number
  readonly healthPoints: number
  readonly orphanPoints: number
  readonly facilityMultiplier: number
  readonly safetyLimitT: number
}

// ゲーム上の暫定案。調査で推定された野生個体の年間死亡率とは区別する。
export const trialSurvivalConfig: SurvivalConfig = {
  // P32 各季の基礎死亡リスク（%）。独立・成熟・高齢期の境界は成長設定を使う。
  basePercent: { early: 4, dependent: 2, young: 1.5, adult: 1, senior: 5, oldest: 10 },
  oldestAge: 25,
  // P33 パーセントポイントを加算してから施設の倍率をかける。
  lowBelow: 30,
  nutritionPoints: 3,
  healthPoints: 5,
  orphanPoints: 4,
  facilityMultiplier: 0.5,
  // P34 満40歳の冬。生物学上の最高寿命を表さない。
  safetyLimitT: 160,
}
