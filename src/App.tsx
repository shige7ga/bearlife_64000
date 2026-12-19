import { useEffect, useRef, useState } from 'react'
import { startGame } from './gameSession'
import type { GameSession } from './gameSession'
import { GameButton, TitleButton } from './components/GameButton'
import { moveScene } from './presentation/presentation'
import { BirthScreen } from './pages/BirthScreen'
import { PlayingScreen } from './pages/PlayingScreen'
import { TitleScreen } from './pages/TitleScreen'

function App() {
  const [session, setSession] = useState<GameSession>({ screen: 'title' })
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const starting = useRef(false)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    // 画面を切り替えたら、キーボードでも先頭から読めるようにする。
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [session.screen, index])

  function begin() {
    // Reactが次の画面を描画する前の連打も防ぐ。生成は開始操作の中だけで行う。
    if (starting.current) return
    starting.current = true
    try {
      setSession(startGame())
      setIndex(0)
      setFailed(false)
    } catch {
      starting.current = false
      setFailed(true)
    }
  }

  function returnToTitle() {
    starting.current = false
    setSession({ screen: 'title' })
  }

  return (
    <main ref={main} tabIndex={-1} aria-labelledby="screen-title" className="outline-none">
      {session.screen === 'title' ? (
        <TitleScreen onStart={begin} failed={failed} />
      ) : session.screen === 'birth' ? (
        <BirthScreen
          birth={session.birth}
          onContinue={() => setSession({ ...session, screen: 'playing' })}
          onTitle={returnToTitle}
        />
      ) : session.screen === 'playing' ? (
        <PlayingScreen
          key={index}
          session={session}
          index={index}
          onMove={(direction) =>
            setIndex((current) => moveScene(current, direction, session.reading.scenes.length))
          }
          onReview={() => setSession({ ...session, screen: 'review' })}
          onProfile={() => setSession({ ...session, screen: 'birth' })}
        />
      ) : (
        <section className="reading-page text-center">
          <p className="subtitle">クマ人生</p>
          <h1 className="page-title" id="screen-title">
            人生の振り返り
          </h1>
          <p className="my-8">このクマの記録を最後まで読みました。</p>
          <GameButton back onClick={() => setSession({ ...session, screen: 'playing' })}>
            最後の場面に戻る
          </GameButton>
          <TitleButton onClick={returnToTitle} />
        </section>
      )}
    </main>
  )
}

export default App
