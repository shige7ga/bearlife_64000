import type { ForestId } from '../types/common'
import type { Forest, Region } from '../types/environment'

// 周辺の条件は一頭ごとに決まる。ここに置くのは出生可能な森と地域の対応だけ。
export interface Birthplace {
  readonly version: string
  readonly region: Region
  readonly defaultForestId: ForestId
  readonly forests: readonly Pick<Forest, 'id' | 'regionId'>[]
}

const commonRegion: Region = {
  id: 'R-common',
  name: '日本の森',
  kind: '架空',
  habitats: [],
  foods: [],
  findingIds: [],
  sourceIds: [],
}

const origin = { id: 'F-origin', regionId: commonRegion.id } satisfies Pick<
  Forest,
  'id' | 'regionId'
>

export const trialBirthplace: Birthplace = {
  version: 'common-forest-v1',
  region: commonRegion,
  defaultForestId: origin.id,
  forests: [origin],
}
