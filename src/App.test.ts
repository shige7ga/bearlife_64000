import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { getBirthProfile, startGame } from './gameSession'
import { BirthScreen } from './pages/BirthScreen'
import { PlayingScreen } from './pages/PlayingScreen'
import { TitleScreen } from './pages/TitleScreen'
import { createLifeRun, simulateLife } from './simulation/lifeSimulation'
import * as random from './simulation/random'

afterEach(() => {
  vi.restoreAllMocks()
})

// Nodeで各画面のHTMLを確認する。ボタン操作とフォーカス移動は実ブラウザで確認する。
describe('クマ人生の入口', () => {
  it('タイトルと再試行の案内を描画するだけではシードを生成しない', () => {
    const generate = vi.spyOn(random, 'generateSeed')
    const title = renderToStaticMarkup(createElement(App))
    expect(title).toContain('クマ人生')
    expect(title).toContain('ニホンツキノワグマの人生シミュレーション')
    expect(title).toContain('生まれる')
    expect(title).toContain('1〜5分（完成時）')
    expect(title).toContain('現在は誕生プロフィールまで')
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
    const { birth } = startGame()
    const profile = createElement(BirthScreen, { birth, onTitle: vi.fn(), onContinue: vi.fn() })
    const first = renderToStaticMarkup(profile)
    const playing = renderToStaticMarkup(
      createElement(PlayingScreen, { birth, onTitle: vi.fn(), onBack: vi.fn() }),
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
    expect(html).toContain('人生を始める')
    expect(html).toContain('タイトルに戻る')
  })
})
