import { GameButton } from '../components/GameButton'
import { PixelArt } from '../components/PixelArt'
import { SiteInformation } from '../components/SiteInformation'

interface TitleScreenProps {
  onStart: () => void
  failed: boolean
}

export function TitleScreen({ onStart, failed }: TitleScreenProps) {
  return (
    <section className="reading-page text-center">
      <header className="title-heading">
        <PixelArt id="title" className="w-[min(64vw,16.5rem)]" />
        <h1
          id="screen-title"
          className="game-title"
          aria-label="64000分の1　クマ人生シミュレーション"
        >
          <span className="game-title-ratio">
            64000<span className="game-title-connector">分の</span>
            <span className="text-forest">1</span>
          </span>{' '}
          <span className="game-title-subtitle">クマ人生シミュレーション</span>
        </h1>
      </header>

      <p className="introduction">
        ある冬、あなたは森の中で生まれます。
        <br />
        何を食べ、どこを歩き、誰と出会う？
        <br />
        一頭のクマの目で、四季をたどります。
      </p>

      {failed && (
        <p role="alert" className="mb-3 font-semibold">
          人生を始められませんでした。もう一度お試しください。
        </p>
      )}
      <GameButton onClick={onStart}>生まれる</GameButton>
      <p className="note mt-4 flex items-center justify-center gap-2">
        <svg
          className="size-4"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <circle cx="10" cy="10" r="8" />
          <path d="M10 5v5l3 2" strokeLinecap="round" />
        </svg>
        プレイ時間の目安 1〜5分
      </p>

      <footer className="title-notes note">
        <div className="divider" aria-hidden="true">
          <svg className="h-5 w-7" viewBox="0 0 28 20" fill="none">
            <path
              d="M14 19C14 11 12 8 6 6M14 16Q15 10 22 6"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path d="M13 12Q2 14 1 3Q12 3 13 12" fill="currentColor" />
            <path d="M15 12Q14 2 27 1Q26 13 15 12" fill="var(--color-accent)" />
          </svg>
        </div>
        <p>現在はニホンツキノワグマの人生を体験できます。</p>
        <p>一頭の記録を、自分のペースで読み進められます。</p>
        <SiteInformation />
      </footer>
    </section>
  )
}
