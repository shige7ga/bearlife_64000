import type { Sex } from '../types/common'

export interface GrowthConfig {
  /** 時間上の授乳期間の最終季節。実際に乳を飲めるかは別途判定する。 */
  readonly nursingEndT: number
  readonly independenceT: number
  readonly maturityAge: Readonly<Record<Sex, number>>
  readonly seniorAge: number
}

// P03・P08 の暫定案。試作時だけ明示的に渡す。実際の個体の発達を断定しない。
export const trialGrowthConfig: GrowthConfig = {
  nursingEndT: 1,
  independenceT: 6,
  maturityAge: { オス: 3, メス: 4 },
  seniorAge: 15,
}
