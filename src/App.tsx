import { useState } from 'react'

const scenes = ['静かな森の風景です。', '季節が移ろう森の風景です。']

const cards = [
  { icon: '🌲', title: '森でのくらし', description: 'クマの目線から、一生を見つめる。' },
  { icon: '🍂', title: '季節のうつろい', description: '春夏秋冬、それぞれの物語へ。' },
  { icon: '📖', title: '人生のふりかえり', description: '歩んだ道を、ひとつの物語に。' },
]

function App() {
  const [sceneIndex, setSceneIndex] = useState(0)

  return (
    <main className="min-h-screen bg-stone-50 px-4 py-8 font-sans text-stone-800 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-6">
          <p className="flex items-center gap-3 text-xl font-bold tracking-wide">
            <span aria-hidden="true">🐻</span>
            クマ人生
          </p>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-900">
            表示サンプル
          </span>
        </header>

        <section
          aria-labelledby="intro-title"
          className="grid items-center gap-8 py-10 md:grid-cols-2 md:gap-12 md:py-16"
        >
          <div>
            <p className="mb-3 text-sm font-semibold tracking-widest text-emerald-800">
              森からはじまる、小さな物語
            </p>
            <h1
              id="intro-title"
              className="text-3xl leading-snug font-bold tracking-tight sm:text-5xl"
            >
              クマの一生を、
              <br />
              のぞいてみよう。
            </h1>
            <p className="mt-5 max-w-md text-base leading-8 text-stone-600">
              生まれてから、一生を終えるまで。クマとしてのくらしを見つめる、人生観察型ゲームをつくっています。
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
            <div
              aria-hidden="true"
              className="mb-5 flex h-28 items-center justify-center rounded-xl bg-emerald-50 text-5xl"
            >
              🌲 🐻 🌲
            </div>
            <p className="text-xs font-semibold tracking-wider text-emerald-800">創作サンプル</p>
            <p aria-live="polite" className="mt-2 min-h-14 text-lg leading-7 font-semibold">
              {scenes[sceneIndex]}
            </p>
            <button
              type="button"
              onClick={() => setSceneIndex((current) => (current + 1) % scenes.length)}
              className="mt-4 w-full cursor-pointer rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800 motion-reduce:transition-none"
            >
              サンプル表示を切り替える
            </button>
            <p className="mt-3 text-xs leading-6 text-stone-500">
              表示確認用のサンプルです。ゲームはまだ始まりません。
            </p>
          </div>
        </section>

        <section aria-labelledby="features-title">
          <h2 id="features-title" className="mb-4 text-lg font-bold">
            これから出会う物語
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {cards.map((card) => (
              <article key={card.title} className="rounded-xl border border-stone-200 bg-white p-6">
                <span aria-hidden="true" className="text-2xl">
                  {card.icon}
                </span>
                <h3 className="mt-4 font-bold">{card.title}</h3>
                <p className="mt-2 text-sm leading-7 text-stone-600">{card.description}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="mt-10 border-t border-stone-200 pt-5 text-xs leading-6 text-stone-500">
          ニホンツキノワグマの一生を描くWebゲーム · 開発中
        </footer>
      </div>
    </main>
  )
}

export default App
