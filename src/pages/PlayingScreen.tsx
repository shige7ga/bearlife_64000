import { GameButton } from '../components/GameButton'
import { StatusGauge } from '../components/StatusGauge'
import { KnowledgeNote } from '../components/KnowledgeNote'
import { sceneClaims } from '../data/knowledge'
import { trialLifeConfig } from '../data/lifeSimulation'
import { eventName } from '../data/stories'
import type { GameSession } from '../gameSession'
import { familyTitles } from '../presentation/presentation'
import { getAge, getSeason } from '../simulation/time'
import type { EventOccurrence, InternalStep, SeasonSnapshot } from '../types/record'

interface Props {
  session: Exclude<GameSession, { screen: 'title' }>
  index: number
  onMove: (direction: 1 | -1) => void
  onReview: () => void
  onProfile: () => void
}

const outcomes: Record<string, string> = {
  mated: '交尾が成立しました。',
  encounter: '交尾には至りませんでした。',
  explore: '遠出をしました。',
  alternative: '別の食べ物を見つけました。',
  illness: '病気で体調を崩しました。',
  accident: '事故でけがをしました。',
  implanted: '着床が成立しました。',
  nursed: '授乳',
  separated: '独り立ち',
  far: '遠くの森に定着',
  near: '近くに定着',
  eat: '採食',
  denned: '入穴',
  emerged: '出穴',
  lowReserve: '越冬前の蓄え不足',
}
function resultText(step: EventOccurrence | InternalStep) {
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
    return step.after.location.kind
  }
  const details = step.result.details
  if (step.eventId === 'E16' && typeof details?.bornCount === 'number')
    return `生まれた子は${details.bornCount}頭です。`
  if (step.eventId === 'E02' && typeof details?.siblings === 'number')
    return details.siblings === 0
      ? 'このクマはひとりっ子です。'
      : `きょうだいが${details.siblings}頭います。`
  return outcomes[step.result.key]
}
function changes(step: EventOccurrence | InternalStep) {
  return (['nutrition', 'health'] as const).flatMap((key) => {
    const from = step.before[key],
      to = step.after[key]
    return from === to
      ? []
      : [
          `${key === 'nutrition' ? '栄養' : '健康'} ${from} → ${to}（${to > from ? '+' : ''}${to - from}）`,
        ]
  })
}
function family(state: SeasonSnapshot) {
  if (state.reproduction.kind === '育児') return `子${state.reproduction.livingCount}頭を育児中`
  if (state.reproduction.kind === '妊娠') return '妊娠中'
  if (state.mother === '同行中') return '母と同行中'
}
export function PlayingScreen({ session, index, onMove, onReview, onProfile }: Props) {
  const { record, reading, birth } = session
  const { season, elapsed, entries } = reading.scenes[index]
  const { t, finish } = season
  const count = reading.scenes.length
  const last = index === count - 1
  const where = finish.location
  const regionId =
    where.kind === '野生'
      ? record.forests.find((f) => f.id === where.forestId)?.regionId
      : trialLifeConfig.facilities.find((f) => f.id === where.facilityId)?.regionId
  const region =
    regionId === trialLifeConfig.initial.birthplace.region.id
      ? trialLifeConfig.initial.birthplace.region.name
      : '地域不明'
  const seasonName = getSeason(t)
  const claims = sceneClaims(
    entries.flatMap(({ step }) => (step.kind === 'イベント' ? [step.eventId] : [])),
  )
  return (
    <section className="reading-page journal">
      <header>
        <div className="flex items-baseline justify-between">
          <span className="font-serif text-lg font-bold">クマ人生</span>
          <span className="note">
            場面 <b>{index + 1}</b> / {count}
          </span>
        </div>
        <progress aria-label="読み進めた場面" value={index + 1} max={count} />
        <p className="subtitle mt-6">
          {!elapsed
            ? '生まれた季節'
            : elapsed === 1
              ? '次の季節へ'
              : `前の場面から${elapsed}季節が経過`}
        </p>
        <h1 className="page-title mt-0" id="screen-title">
          {getAge(t)}歳の{seasonName}
        </h1>
        <p className="note">
          {[region, record.profile.sex, where.kind, family(finish)].filter(Boolean).join('　·　')}
        </p>
      </header>
      <section aria-label="季節終了時の状態" className="my-5 border-y border-sage py-4 grid gap-2">
        <StatusGauge label="栄養状態" value={finish.nutrition} max={birth.maxPoints} />
        <StatusGauge label="健康状態" value={finish.health} max={birth.maxPoints} />
        <p className="note">季節終了時の点数 · ゲーム上の仮定</p>
      </section>
      <div className="chronicle">
        {entries.map(({ step, description, line }) => {
          const title =
            step.kind === 'イベント'
              ? eventName(step.eventId)
              : step.reproductionResult
                ? familyTitles[step.reproductionResult]
                : '暮らす場所の変化'
          const result = resultText(step)
          return (
            <article key={step.order}>
              <h2>{title}</h2>
              {description ? (
                <p>{description.text}</p>
              ) : (
                step.kind === 'イベント' && <p>この季節に「{title}」が記録されました。</p>
              )}
              {line && (
                <blockquote>
                  <small>{line.speaker}</small>「{line.text}」
                </blockquote>
              )}
              {result && <p className="note">記録 · {result}</p>}
              {changes(step).map((change) => (
                <p className="note font-semibold" key={change}>
                  {change}
                </p>
              ))}
            </article>
          )
        })}
      </div>
      {last && (
        <p className="border-y border-sage py-3">
          {record.ending.kind === '死亡'
            ? `${getAge(t)}歳の${seasonName}、このクマは生涯を終えました。死因は${record.ending.cause}です。`
            : 'シミュレーションの安全上限に達したため、ここで観察を終えます。'}
          {record.ending.kind === '死亡' &&
            finish.reproduction.kind === '育児' &&
            '残された子のその後は不明です。'}
        </p>
      )}
      <p className="note my-3">状況描写とセリフは創作です。</p>
      <KnowledgeNote claims={claims} />
      <nav aria-label="場面の移動" className="my-5 flex items-center gap-4">
        <button
          className="back-button m-0 shrink-0 disabled:opacity-45"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          ← 前へ
        </button>
        <GameButton onClick={last ? onReview : () => onMove(1)}>
          {last ? '人生を振り返る' : '次の出来事へ'}
        </GameButton>
      </nav>
      {index === 0 && (
        <button className="back-button" onClick={onProfile}>
          誕生プロフィールに戻る
        </button>
      )}
    </section>
  )
}
