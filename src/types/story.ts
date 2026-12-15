import type {
  AtLeastOne,
  DescriptionId,
  EventId,
  EvidenceBasis,
  LineId,
  NonEmptyList,
  ResultKey,
  RouteKey,
} from './common'
import type { Conditions, EventConditionFields, NumericRange } from './event'
import type { ClaimRef } from './evidence'
import type { LifeEnding } from './record'

export type Speaker = '主人公' | '母' | '他のクマ' | '人間' | '語り手'

interface StoryConditionFields extends EventConditionFields {
  readonly routeKey?: NonEmptyList<RouteKey>
  readonly result?: NonEmptyList<ResultKey>
  readonly siblings?: NumericRange
  readonly ending?: NonEmptyList<LifeEnding['kind']>
}

// 結果キーだけで絞る場合も有効な文章条件になる。
export type StoryCondition = AtLeastOne<StoryConditionFields>

interface TextContent extends Conditions<StoryCondition> {
  readonly eventId: EventId
  readonly speaker: Speaker
  readonly text: string
  readonly order: number
  readonly basis: EvidenceBasis
  readonly pair?: string
  readonly slots?: readonly ('siblings' | 'age' | 'season' | 'bornCount' | 'livingCount')[]
  readonly claimRefs?: readonly ClaimRef[]
}

export type StoryText = TextContent &
  (
    | { readonly kind: '描写'; readonly id: DescriptionId }
    | { readonly kind: 'セリフ'; readonly id: LineId }
  )
