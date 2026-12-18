import { useEffect, useRef, useState } from 'react'
import { startGame } from './gameSession'
import type { GameSession } from './gameSession'
import { BirthScreen } from './pages/BirthScreen'
import { PlayingScreen } from './pages/PlayingScreen'
import { TitleScreen } from './pages/TitleScreen'

function App() {
  const [session, setSession] = useState<GameSession>({ screen: 'title' })
  const [failed, setFailed] = useState(false)
  const starting = useRef(false)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    // 画面を切り替えたら、キーボードでも先頭から読めるようにする。
    main.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [session.screen])

  function begin() {
    // Reactが次の画面を描画する前の連打も防ぐ。生成は開始操作の中だけで行う。
    if (starting.current) return
    starting.current = true
    try {
      setSession(startGame())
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
      ) : (
        <PlayingScreen
          birth={session.birth}
          onBack={() => setSession({ ...session, screen: 'birth' })}
          onTitle={returnToTitle}
        />
      )}
    </main>
  )
}

export default App
