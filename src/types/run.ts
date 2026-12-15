import type { Profile } from './bear'

// シードの解釈・乱数の生成方法は Issue #17 で決める。
export interface RunSpec {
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
  readonly random: string
  readonly stories: string
  readonly sceneSelection: string
  readonly findings: string
  readonly sources: string
  readonly cases: string
}
