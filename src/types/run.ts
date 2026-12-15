import type { Profile } from './bear'

export interface RunSpec {
  /** 32ビット符号なし整数を、先頭の余分な0を付けずに10進表記で残す。 */
  readonly seed: string
  readonly versions: RunVersions
  readonly overrides?: Partial<Profile> & {
    readonly nutrition?: number
    readonly health?: number
    readonly nearVillage?: boolean
    readonly trappingArea?: boolean
  }
}

export interface RunVersions {
  readonly rules: string
  readonly parameters: string
  readonly events: string
  readonly regions: string
  /** 生成時の RANDOM_VERSION。再現時は同じ版の乱数処理を使う。 */
  readonly random: string
  readonly stories: string
  readonly sceneSelection: string
  readonly findings: string
  readonly sources: string
  readonly cases: string
}
