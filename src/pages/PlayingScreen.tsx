import { BackButton, GameButton } from '../components/GameButton'
import { StatusGauge } from '../components/StatusGauge'
import { KnowledgeNote } from '../components/KnowledgeNote'
import { PixelArt, SceneIllustration } from '../components/PixelArt'
import { trialLifeConfig } from '../data/lifeSimulation'
import { eventName } from '../data/stories'
import type { GameSession } from '../gameSession'
import { lifeIllustration, sceneEventIcon } from '../presentation/illustration'
import { familyTitles } from '../presentation/presentation'
import { getAge, getSeason } from '../simulation/time'
import { resultText } from '../presentation/resultText'
import type { EventOccurrence, InternalStep, SeasonSnapshot } from '../types/record'

interface Props {
  session: Exclude<GameSession, { screen: 'title' }>
  index: number
  onMove: (direction: 1 | -1) => void
  onReview: () => void
  onProfile: () => void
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
  const { season, elapsed, entries, knowledge, notes } = reading.scenes[index]
  const { t, finish } = season
  const count = reading.scenes.length
  const last = index === count - 1
  const where = finish.location
  const facility =
    where.kind === '野生'
      ? undefined
      : trialLifeConfig.facilities.find((f) => f.id === where.facilityId)
  const regionId =
    where.kind === '野生'
      ? record.forests.find((f) => f.id === where.forestId)?.regionId
      : facility?.regionId
  const region =
    regionId === trialLifeConfig.initial.birthplace.region.id
      ? trialLifeConfig.initial.birthplace.region.name
      : '地域不明'
  const seasonName = getSeason(t)
  const illustration = lifeIllustration(t, finish, record.profile.sex)
  const eventIcon = sceneEventIcon(season)
  return (
    <section className="reading-page journal">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="font-serif font-bold">64000分の1{'　'}クマ人生シミュレーション</span>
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
        <div className="scene-heading">
          <div>
            <h1 className="page-title mt-0" id="screen-title">
              {getAge(t)}歳の{seasonName}
            </h1>
            <p className="note">
              {[
                region,
                record.profile.sex,
                where.kind === '園' ? '動物園' : where.kind,
                family(finish),
              ]
                .filter(Boolean)
                .join('　·　')}
            </p>
            {where.kind === '園' && (
              <p className="note">
                {facility?.name && `${facility.name} · `}
                {reading.zooName && `飼育名「${reading.zooName}」（創作） · `}
                {getAge(where.enteredAt)}歳の{getSeason(where.enteredAt)}に入園
              </p>
            )}
          </div>
          <SceneIllustration {...illustration} />
        </div>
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
                : step.before.location.kind === '保護' && step.after.location.kind === '野生'
                  ? '野生への復帰'
                  : step.after.location.kind === '園'
                    ? '動物園への入園'
                    : '暮らす場所の変化'
          const result = resultText(step)
          return (
            <article key={step.order}>
              <h2>
                {eventIcon?.order === step.order && (
                  <PixelArt id={eventIcon.icon} className="art-icon" />
                )}
                {title}
              </h2>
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
            ? `${getAge(t)}歳の${seasonName}、このクマは${where.kind === '園' ? '動物園で' : ''}生涯を終えました。死因は${record.ending.cause}です。`
            : 'シミュレーションの安全上限に達したため、ここで観察を終えます。'}
          {record.ending.kind === '死亡' &&
            finish.reproduction.kind === '育児' &&
            '残された子のその後は不明です。'}
        </p>
      )}
      <p className="note my-3">状況描写とセリフは創作です。</p>
      <nav aria-label="場面の移動" className="scene-navigation my-5 flex items-center gap-4">
        <BackButton
          className="m-0 shrink-0 disabled:opacity-45"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          ← 前へ
        </BackButton>
        <GameButton onClick={last ? onReview : () => onMove(1)}>
          {last ? '人生を振り返る' : '次の出来事へ'}
        </GameButton>
      </nav>
      {index === 0 && (
        <BackButton className="mt-0 mb-5" onClick={onProfile}>
          誕生プロフィールに戻る
        </BackButton>
      )}
      <KnowledgeNote
        knowledge={knowledge}
        repeated={notes.filter((note) => note.repeated).map((note) => note.id)}
        showPoints
      />
    </section>
  )
}
