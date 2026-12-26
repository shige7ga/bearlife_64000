import type { EventOccurrence, InternalStep } from '../types/record'

const outcomes: Record<string, string> = {
  mated: '交尾が成立しました。',
  encounter: '交尾には至りませんでした。',
  explore: '遠出をしました。',
  alternative: '別の食べ物を見つけました。',
  illness: '病気で体調を崩しました。',
  accident: '事故でけがをしました。',
  implanted: '着床が成立しました。',
  separated: '母と離れ、ひとりで暮らし始めました。',
  far: '生まれた森から離れた場所で暮らすようになりました。',
  near: '生まれた森の近くで暮らすようになりました。',
  eat: '見つけた食べ物を口にしました。',
  denned: '冬眠のために穴に入りました。',
  emerged: '母と一緒に穴の外へ出ました。',
  lostMother: '母の死亡が確認されました。',
  captured: '捕獲されました。',
  released: '学習放獣で野生に戻りました。',
  seenAgain: '里の近くで再び目撃されました。',
  admitted: '保護施設に移りました。',
  known: 'このクマの顔を覚え、会いに来る人ができました。',
  removed: 'この環境年度の誘引物がなくなりました。',
  lowReserve: '蓄えが少ないまま、冬を迎えました。',
}
export function resultText(step: EventOccurrence | InternalStep) {
  if (step.kind === '内部処理') {
    const before = step.before.reproduction
    const after = step.after.reproduction
    if (before.kind === '育児' && step.reproductionResult === '子別れ')
      return `育てた子${before.livingCount}頭が独り立ちしました。`
    if (
      before.kind === '育児' &&
      (step.reproductionResult === '全頭喪失' || step.reproductionResult === '一部喪失')
    )
      return `育児中の子は${before.livingCount}頭から${after.kind === '育児' ? after.livingCount : 0}頭になりました。`
    if (step.before.location.kind === '保護' && step.after.location.kind === '野生')
      return '治療後、保護される前に暮らしていた森へ戻りました。'
    if (step.action === '移動' && step.after.location.kind === '園')
      return '治療を終え、動物園へ移りました。'
    return step.after.location.kind
  }
  const details = step.result.details
  if ((step.eventId === 'E22' || step.eventId === 'E23') && details?.recapture === true)
    return '以前にも捕獲されたことがあり、今回は再捕獲です。'
  if (step.eventId === 'E16' && typeof details?.bornCount === 'number')
    return `生まれた子は${details.bornCount}頭です。`
  if (step.eventId === 'E02' && typeof details?.siblings === 'number')
    return details.siblings === 0
      ? 'このクマはひとりっ子です。'
      : `きょうだいが${details.siblings}頭います。`
  return outcomes[step.result.key]
}
