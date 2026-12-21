import { useEffect, useRef, useState } from 'react'
import { startGame } from './gameSession'
import type { GameSession } from './gameSession'
import { ReviewScreen } from './pages/ReviewScreen'
import { moveScene } from './presentation/presentation'
import { BirthScreen } from './pages/BirthScreen'
import { PlayingScreen } from './pages/PlayingScreen'
import { TitleScreen } from './pages/TitleScreen'

function App() {
  const [session, setSession] = useState<GameSession>({ screen: 'title' })
  const [index, setIndex] = useState(0)
  const [failed, setFailed] = useState(false)
  const starting = useRef(false)
  const replaying = useRef(false)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    // 画面を切り替えたら、キーボードでも先頭から読めるようにする。
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    if (session.screen !== 'review') replaying.current = false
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
    setFailed(false)
    setSession({ screen: 'title' })
  }

  function replay() {
    if (replaying.current) return
    replaying.current = true
    starting.current = false
    try {
      setSession(startGame())
      setIndex(0)
      setFailed(false)
      starting.current = true
    } catch {
      replaying.current = false
      setFailed(true)
    }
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
        <ReviewScreen
          session={session}
          failed={failed}
          onReplay={replay}
          onBack={() => {
            setFailed(false)
            setSession({ ...session, screen: 'playing' })
          }}
          onTitle={returnToTitle}
        />
      )}
    </main>
  )
}

export default App
