import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { trialLifeConfig } from './data/lifeSimulation'
import { prepareReading, type FinishedLife } from './presentation/presentation'
import * as storySelection from './presentation/storySelection'
import { getBirthProfile, startGame } from './gameSession'
import { BirthScreen } from './pages/BirthScreen'
import { PlayingScreen } from './pages/PlayingScreen'
import { ReviewScreen } from './pages/ReviewScreen'
import { TitleScreen } from './pages/TitleScreen'
import { createLifeRun, simulateLife } from './simulation/lifeSimulation'
import * as random from './simulation/random'

afterEach(() => {
  vi.restoreAllMocks()
})

// Nodeで各画面のHTMLを確認する。ボタン操作とフォーカス移動は実ブラウザで確認する。
describe('クマ人生の入口', () => {
  it('誕生した冬に終わる人生を振り返り、安全上限とは区別する', () => {
    const record = simulateLife(createLifeRun('42', { nutrition: 0 }))
    const session = {
      screen: 'review' as const,
      record,
      birth: getBirthProfile(record),
      reading: prepareReading(record),
    }
    const html = renderToStaticMarkup(
      createElement(ReviewScreen, {
        session,
        failed: false,
        onReplay: vi.fn(),
        onBack: vi.fn(),
        onTitle: vi.fn(),
      }),
    )
    expect(html).toContain('生まれた冬に、一生を終えました')
    expect(html).toContain('誕生から0季節経過')
    expect(html).toContain('もう一度、生まれる')
    expect(html).toContain('すべての出来事を見る')
    expect(html).not.toContain('安全上限に達した')
    expect(html).not.toContain('人間との関わり')
    expect(html).not.toContain('F-origin')
    expect(html).toContain('最後に暮らした場所 生まれた森')
    expect(html.indexOf('もう一度、生まれる')).toBeLessThan(html.indexOf('人生の年表'))
  })
  it('タイトルと再試行の案内を描画するだけではシードを生成しない', () => {
    const generate = vi.spyOn(random, 'generateSeed')
    const title = renderToStaticMarkup(createElement(App))
    expect(title).toContain('64000分の1')
    expect(title).toContain('クマ人生シミュレーション')
    expect(title).toContain('現在はニホンツキノワグマの人生を体験できます。')
    expect(title.indexOf('現在はニホンツキノワグマの人生を体験できます。')).toBeGreaterThan(
      title.indexOf('<footer'),
    )
    expect(title).not.toContain('Cloudflare')
    expect(title).toContain('生まれる')
    expect(title).toContain('1〜5分')
    expect(title).toContain('自分のペースで')
    expect(title).not.toContain('role="alert"')
    const retry = renderToStaticMarkup(
      createElement(TitleScreen, { onStart: vi.fn(), failed: true }),
    )
    expect(retry).toContain('role="alert"')
    expect(retry).toContain('生まれる')
    expect(generate).not.toHaveBeenCalled()
  })

  it('同じ個体で誕生画面と次の画面を描画し直しても、新しいシードを消費しない', () => {
    const generate = vi.spyOn(random, 'generateSeed').mockReturnValue('3')
    const session = startGame()
    const { birth } = session
    const profile = createElement(BirthScreen, { birth, onTitle: vi.fn(), onContinue: vi.fn() })
    const first = renderToStaticMarkup(profile)
    const playing = renderToStaticMarkup(
      createElement(PlayingScreen, {
        session,
        index: 0,
        onMove: vi.fn(),
        onReview: vi.fn(),
        onProfile: vi.fn(),
      }),
    )
    for (const html of [first, playing]) {
      expect(html).toContain(birth.region)
      expect(html).toContain(birth.sex)
      expect(html).toContain('0歳')
      expect(html).toContain('冬')
      expect(html).not.toContain('自然死')
    }
    expect(renderToStaticMarkup(profile)).toBe(first)
    expect(generate).toHaveBeenCalledTimes(1)
  })

  it.each([
    [1, 'ひとりっ子'],
    [3, '2頭'],
  ] as const)('同腹数%d頭の表示と誕生時点の点数を反映する', (litterSize, siblings) => {
    const record = simulateLife(createLifeRun('7', { litterSize, nutrition: 43, health: 72 }))
    const birth = getBirthProfile(record)
    const html = renderToStaticMarkup(
      createElement(BirthScreen, { birth, onTitle: vi.fn(), onContinue: vi.fn() }),
    )
    expect(html).toContain('ニホンツキノワグマ')
    expect(html).toContain(siblings)
    expect(html).toContain('母と一緒')
    expect(html).toContain('aria-valuenow="43"')
    expect(html).toContain('aria-valuenow="72"')
    expect(html).toContain('冬の森に生まれました')
    expect(html).toContain('表現とゲーム上の仮定')
    expect(html).toContain('人生を始める')
    expect(html).toContain('タイトルに戻る')
  })
})

function renderScene(record: FinishedLife, index: number) {
  const session = {
    screen: 'playing' as const,
    record,
    birth: getBirthProfile(record),
    reading: prepareReading(record),
  }
  return renderToStaticMarkup(
    createElement(PlayingScreen, {
      session,
      index,
      onMove: vi.fn(),
      onReview: vi.fn(),
      onProfile: vi.fn(),
    }),
  )
}

describe('観察記録の表示', () => {
  it('前の場面に戻ったときや振り返りを表示した後も、開始時に選んだ文章を使う', () => {
    vi.spyOn(random, 'generateSeed').mockReturnValue('3')
    const choose = vi.spyOn(storySelection, 'selectText')
    const session = startGame()
    const count = choose.mock.calls.length
    expect(count).toBeGreaterThan(0)
    const show = (index: number) =>
      renderToStaticMarkup(
        createElement(PlayingScreen, {
          session: { ...session, screen: 'playing' },
          index,
          onMove: vi.fn(),
          onReview: vi.fn(),
          onProfile: vi.fn(),
        }),
      )
    const first = show(0)
    const footerStart = first.indexOf('<footer')
    const sceneBody = first.slice(0, footerStart)
    const footer = first.slice(footerStart)
    expect(sceneBody).not.toMatch(
      /<progress|読み進めた場面|>記録 ·|季節終了時の点数|状況描写.*創作/,
    )
    expect(sceneBody).toContain('母の乳を飲む')
    expect(footer).toContain('実測された体重変化ではありません')
    expect(footer).toContain('表現とゲーム上の仮定')
    expect(show(1)).not.toBe(first)
    expect(show(0)).toBe(first)
    renderToStaticMarkup(
      createElement(ReviewScreen, {
        session: { ...session, screen: 'review' },
        failed: false,
        onReplay: vi.fn(),
        onBack: vi.fn(),
        onTitle: vi.fn(),
      }),
    )
    expect(show(0)).toBe(first)
    expect(choose).toHaveBeenCalledTimes(count)
  })

  it('イベント前後の実差だけを表示し、ゲージには同季の終了値を使う', () => {
    const life = simulateLife(createLifeRun('3'))
    const season = life.seasons[1]
    const event = season.steps.find((step) => step.kind === 'イベント')!
    const meal = {
      ...event,
      eventId: 'E05' as const,
      result: { key: 'eat' },
      before: { ...event.before, nutrition: 98, health: 70 },
      after: { ...event.after, nutrition: 100, health: 70 },
    }
    const spring = {
      ...season,
      steps: [meal],
      finish: { ...season.finish, nutrition: 100, health: 70 },
    }
    const html = renderScene(
      { ...life, seasons: [life.seasons[0], spring, ...life.seasons.slice(2)] },
      1,
    )
    expect(html).toContain('栄養 98 → 100（+2）')
    expect(html).not.toContain('健康 70 →')
    expect(html).toContain('aria-valuenow="100"')
    expect(html).toContain('aria-valuenow="70"')
    expect(html.indexOf('aria-label="場面の移動"')).toBeLessThan(
      html.indexOf('class="knowledge-note'),
    )
  })

  it('安全上限の場面は観察終了として表示し、最後のボタンで振り返りに進める', () => {
    const config = {
      ...trialLifeConfig,
      survival: { ...trialLifeConfig.survival, safetyLimitT: 1 },
    }
    const record = simulateLife(createLifeRun('3', undefined, config), config)
    expect(record.ending.kind).toBe('安全上限')
    const html = renderScene(record, 1)
    expect(html).toContain('ここで観察を終えます')
    expect(html).toContain('人生を振り返る')
    expect(html).not.toContain('死因')
    expect(html).not.toContain('生涯を終えました')
  })
})
