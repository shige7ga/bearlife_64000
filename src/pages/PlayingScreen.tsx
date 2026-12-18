import sleepingCub from '../assets/sleeping-cub.svg'
import { GameButton, TitleButton } from '../components/GameButton'
import type { BirthProfile } from '../gameSession'

interface PlayingScreenProps {
  birth: BirthProfile
  onBack: () => void
  onTitle: () => void
}

// Issue #25で、同じ一生の記録を季節ごとに読み進める画面へ拡張する。
export function PlayingScreen({ birth, onBack, onTitle }: PlayingScreenProps) {
  return (
    <section className="reading-page text-center">
      <img src={sleepingCub} width="144" height="66" className="pixel-art" alt="" />
      <h1 id="screen-title" className="page-title">
        はじまりの{birth.season}
      </h1>
      <p className="subtitle">
        {birth.region}・{birth.age}歳・{birth.sex}
      </p>
      <p className="my-9 border-y border-sage/70 py-8">この先の物語は準備中です。</p>
      <GameButton back onClick={onBack}>
        プロフィールに戻る
      </GameButton>
      <TitleButton onClick={onTitle} />
    </section>
  )
}
