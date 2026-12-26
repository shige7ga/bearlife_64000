import { KnowledgeNote } from '../components/KnowledgeNote'
import { SceneIllustration } from '../components/PixelArt'
import { SiteInformation } from '../components/SiteInformation'
import { lifeIllustration } from '../presentation/illustration'
import { sceneClaims } from '../presentation/knowledge'
import { GameButton, TitleButton } from '../components/GameButton'
import { eventName, stories } from '../data/stories'
import type { GameSession } from '../gameSession'
import { familyTitles } from '../presentation/presentation'
import { getAge, getSeason } from '../simulation/time'
import { resultText } from '../presentation/resultText'

type Session = Exclude<GameSession, { screen: 'title' }>
export function ReviewScreen({
  session,
  onReplay,
  onBack,
  onTitle,
  failed,
}: {
  session: Session
  onReplay: () => void
  onBack: () => void
  onTitle: () => void
  failed: boolean
}) {
  const { record, birth, reading } = session
  const { review } = reading
  const t = record.ending.recordKey.t
  const lastLocation = record.seasons.at(-1)?.finish.location
  const highlight = review.timeline.find(
    (item) => item.key.t === review.highlight.t && item.key.order === review.highlight.order,
  )
  const moment = highlight?.step.after
  const illustration =
    highlight && moment && moment.location.kind !== '捕獲中'
      ? lifeIllustration(
          highlight.key.t,
          { ...moment, location: moment.location },
          record.profile.sex,
          [highlight.step],
        )
      : undefined
  const selection = reading.selections.find(
    (item) =>
      item.recordKey.t === review.highlight.t && item.recordKey.order === review.highlight.order,
  )
  const description =
    selection && !selection.fallback
      ? stories.find((item) => item.id === selection.descriptionId)?.text
      : undefined
  function title(entry: (typeof review.timeline)[number]) {
    return entry.step.kind === 'イベント'
      ? eventName(entry.step.eventId)
      : (familyTitles[entry.step.reproductionResult!] ??
          (entry.step.before.location.kind === '保護' && entry.step.after.location.kind === '野生'
            ? '野生への復帰'
            : entry.step.after.location.kind === '園'
              ? '動物園への入園'
              : '暮らす場所の変化'))
  }
  const ending =
    record.ending.kind === '死亡'
      ? t === 0
        ? '生まれた冬に、一生を終えました。'
        : `${getAge(t)}歳の${getSeason(t)}、${lastLocation?.kind === '園' ? '動物園で' : ''}一生を終えました。`
      : 'シミュレーションの安全上限に達したため、ここで観察を終えました。'
  const lastPlace =
    lastLocation?.kind === '野生'
      ? lastLocation.forestId === record.profile.birthForestId
        ? '生まれた森'
        : '生まれた森から離れた森'
      : lastLocation?.kind === '園'
        ? '動物園'
        : lastLocation?.kind === '保護'
          ? '保護施設'
          : undefined
  return (
    <section className="reading-page journal">
      <header>
        <p className="subtitle">64000分の1{'　'}クマ人生シミュレーション</p>
        <h1 id="screen-title" className="page-title">
          人生を振り返る
        </h1>
        <p>{ending}</p>
      </header>
      <section className="my-8">
        <h2 className="text-xl font-semibold">人生の概要</h2>
        <p className="font-semibold">
          最後の季節 {getAge(t)}歳・{getSeason(t)}（誕生から{t}季節経過）
        </p>
        {record.ending.kind === '死亡' && <p>死因 {record.ending.cause}</p>}
        <p>
          {birth.region}で誕生 · {birth.sex} · きょうだい{birth.siblings}頭
        </p>
        <p>暮らした森 {review.forests}か所</p>
        {lastPlace && <p>最後に暮らした場所 {lastPlace}</p>}
        <p>
          {review.timeline.some(
            (item) => item.step.kind === 'イベント' && item.step.eventId === 'E12',
          )
            ? '生まれた森から遠くに定着しました。'
            : review.timeline.some(
                  (item) => item.step.kind === 'イベント' && item.step.eventId === 'E13',
                )
              ? '生まれた森の近くに定着しました。'
              : '定着の記録はありません。'}
        </p>
        <p>
          出来事 {review.eventKinds}種類・延べ{review.eventCount}件 · 冬眠穴への入穴 {review.dens}回
        </p>
      </section>
      <section className="my-8">
        <h2 className="text-xl font-semibold">家族との関わり</h2>
        <p>
          {review.motherLost
            ? '母を失いました。'
            : review.motherSeparated
              ? '母と子別れしました。'
              : '母との同行から人生が始まりました。'}
        </p>
        <p>
          出会い {review.encounters}回 · 交尾成立 {review.matings}回
        </p>
        {birth.sex === 'メス' && (
          <>
            <p>着床成立 {review.implantations}回</p>
            <p>
              出産 {review.births}回 · 生まれた子 {review.cubs}頭
            </p>
            <p>
              独り立ちした子 {review.separated}頭 · 育児中に失った子 {review.lost}頭
            </p>
          </>
        )}
        {record.ending.kind === '死亡' &&
          record.seasons.at(-1)?.finish.reproduction.kind === '育児' && (
            <p>残された子たちのその後は分かりません。</p>
          )}
      </section>
      {(review.appearances > 0 ||
        review.captures > 0 ||
        review.releases > 0 ||
        review.protected) && (
        <section className="my-8">
          <h2 className="text-xl font-semibold">人間との関わり</h2>
          <p>
            出没 {review.appearances}回 · 捕獲 {review.captures}回 · 学習放獣 {review.releases}回
            {review.captures > 0 &&
              `（管理目的 ${review.managementCaptures}回・錯誤 ${review.incidentalCaptures}回・うち再捕獲 ${review.recaptures}回）`}
            {` · 保護 ${review.careAdmissions}回 · 治療後の野生復帰 ${review.careReturns}回`}
          </p>
        </section>
      )}
      {review.zooEnteredAt !== undefined && (
        <section className="my-8">
          <h2 className="text-xl font-semibold">動物園での暮らし</h2>
          {reading.zooName && <p>飼育名「{reading.zooName}」</p>}
          <p>
            {getAge(review.zooEnteredAt)}歳の{getSeason(review.zooEnteredAt)}に入園 · 園で
            {review.zooSeasons}季節
          </p>
          {review.becamePopular && <p>来園者の人気者になりました。</p>}
        </section>
      )}
      <section className="my-8">
        <div className={illustration ? 'scene-heading' : undefined}>
          <div>
            <h2 className="text-xl font-semibold">心に残る場面</h2>
            {highlight && (
              <>
                <p>
                  {getAge(highlight.key.t)}歳・{getSeason(highlight.key.t)} {title(highlight)}
                </p>
                <p>{description ?? 'この出来事が人生の記録に残りました。'}</p>
              </>
            )}
          </div>
          {illustration && <SceneIllustration {...illustration} />}
        </div>
        <p>
          {review.births > 0
            ? '母に育てられたクマは、やがて自分の子を迎えました。'
            : t === 0
              ? '冬の寝床で始まった、一頭のクマの記録です。'
              : '季節を重ねながら、森での足取りが記録されました。'}
        </p>
      </section>
      <nav aria-label="振り返りからの移動" className="grid gap-3">
        {failed && (
          <p role="alert" className="text-center">
            人生を始められませんでした。もう一度お試しください。
          </p>
        )}
        <GameButton onClick={onReplay}>もう一度、生まれる</GameButton>
        <GameButton back onClick={onBack}>
          最後の場面に戻る
        </GameButton>
        <TitleButton onClick={onTitle} />
      </nav>
      <section className="my-8">
        <h2 className="text-xl font-semibold">人生の年表</h2>
        <div className="chronicle">
          {review.timeline
            .filter((item) => item.important)
            .map((item) => (
              <article key={`${item.key.t}-${item.key.order}`}>
                <p>
                  {getAge(item.key.t)}歳・{getSeason(item.key.t)} {title(item)}
                </p>
                {resultText(item.step) && <p className="note">{resultText(item.step)}</p>}
              </article>
            ))}
        </div>
        <details>
          <summary>すべての出来事を見る</summary>
          <div className="chronicle">
            {review.timeline.map((item) => (
              <article key={`${item.key.t}-${item.key.order}`}>
                <p>
                  {getAge(item.key.t)}歳・{getSeason(item.key.t)} {title(item)}
                </p>
                {resultText(item.step) && <p className="note">{resultText(item.step)}</p>}
              </article>
            ))}
          </div>
        </details>
      </section>
      <KnowledgeNote
        knowledge={sceneClaims(
          review.timeline.map((item) => item.step),
          record,
        )}
        review
      />
      <footer>
        <SiteInformation />
      </footer>
    </section>
  )
}
