import { describe, expect, it, vi } from 'vitest'
import type { WeightedOption } from '../types/parameter'
import {
  RANDOM_VERSION,
  chance,
  createRandom,
  createRandomStreams,
  generateSeed,
  pick,
  pickWeighted,
  randomInt,
} from './random'
import type { Random } from './random'

const maxSeed = 0xffff_ffff
const belowOne = maxSeed / 2 ** 32

// 浮動小数点の丸めに頼らず、32ビット整数に戻して固定の期待値と照合する。
function firstFour(random: Random) {
  return Array.from({ length: 4 }, () => random() * 2 ** 32)
}

describe('新規シードと再現', () => {
  it('新規作成時だけWeb Cryptoを使い、記録した10進文字列から再現できる', () => {
    const getRandomValues = vi.fn((values: Uint32Array) => {
      values[0] = maxSeed
      return values
    })
    vi.stubGlobal('crypto', { getRandomValues })
    try {
      const seed = generateSeed()
      expect(seed).toBe('4294967295')
      expect(firstFour(createRandomStreams(seed).life)).toEqual(firstFour(createRandom(maxSeed)))
      expect(getRandomValues).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('最小と最大のシードで決まった乱数列になる', () => {
    expect(firstFour(createRandom(0))).toEqual([1684164658, 3653269916, 2939563536, 2141751570])
    expect(firstFour(createRandom('4294967295'))).toEqual([
      3950124170, 4293442868, 1302505678, 2762329221,
    ])
  })

  it('同じシードで作り直すと先頭に戻り、別の代表値では列が変わる', () => {
    const random = createRandom('0')
    const original = firstFour(random)
    random()
    expect(firstFour(createRandom(0))).toEqual(original)
    expect(firstFour(createRandom(1))).not.toEqual(original)
  })

  it('複数の生成器を交互に呼んでも互いの状態を進めない', () => {
    const a = createRandom(42)
    const b = createRandom(42)
    const expected = firstFour(a)
    expect(firstFour(b)).toEqual(expected)
    const next = a()
    const following = a()
    expect(b()).toBe(next)
    expect(b()).toBe(following)
  })

  it('生成する小数は0以上1未満で、範囲の下端にも到達できる', () => {
    // 最初の加算で状態がちょうど0に戻るシード。
    expect(createRandom(2 ** 32 - 0x9e3779b9)()).toBe(0)
    const random = createRandom(maxSeed)
    for (let i = 0; i < 256; i++) {
      const value = random()
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    }
  })

  it.each([
    -1,
    maxSeed + 1,
    0.1,
    NaN,
    Infinity,
    -Infinity,
    '',
    ' ',
    '00',
    '01',
    '+1',
    '-0',
    '1.0',
    '1e2',
    '0x10',
    '１２',
    '1 ',
    '4294967296',
    'NaN',
    'Infinity',
  ])('不正なシード %j を別の値に丸めず拒否する', (seed) => {
    expect(() => createRandom(seed)).toThrow(RangeError)
    expect(() => createRandomStreams(seed)).toThrow(RangeError)
  })
})

describe('人生用と演出用の分離', () => {
  it('版と、シード42から始まる両方の列を固定する', () => {
    const { life, presentation } = createRandomStreams('42')
    expect(RANDOM_VERSION).toBe('splitmix32-v1')
    expect(firstFour(life)).toEqual([551831576, 144025891, 322543647, 3034809370])
    expect(firstFour(presentation)).toEqual([128505748, 1482607845, 592170080, 1570404495])
  })

  it('片方だけを何度消費してももう一方の続きは変わらない', () => {
    const a = createRandomStreams(maxSeed)
    const b = createRandomStreams('4294967295')
    expect(a.life()).toBe(b.life())
    for (let i = 0; i < 100; i++) a.presentation()
    expect(firstFour(a.life)).toEqual(firstFour(b.life))
    const c = createRandomStreams(maxSeed)
    expect(firstFour(b.presentation)).toEqual(firstFour(c.presentation))
  })
})

describe('整数・確率・配列からの選択', () => {
  it('負の値を含む範囲でも両端を選べる', () => {
    expect(randomInt(() => 0, -3, 4)).toBe(-3)
    expect(randomInt(() => 0.5, -3, 4)).toBe(1)
    expect(randomInt(() => belowOne, -3, 4)).toBe(4)
    expect(randomInt(() => belowOne, 0, maxSeed)).toBe(maxSeed)
  })

  it.each([
    [1, 0],
    [0.5, 1],
    [0, 1.5],
    [NaN, 1],
    [0, Infinity],
    [-Infinity, 0],
    [0, maxSeed + 1],
    [2 ** 53, 2 ** 53],
  ])('不正な整数範囲 %s 〜 %s では抽選しない', (min, max) => {
    const random = vi.fn(() => 0)
    expect(() => randomInt(random, min, max)).toThrow(RangeError)
    expect(random).not.toHaveBeenCalled()
  })

  it('確率より小さいときだけ成立する', () => {
    expect(chance(() => 0.299, 0.3)).toBe(true)
    expect(chance(() => 0.3, 0.3)).toBe(false)
    expect(chance(() => 0.301, 0.3)).toBe(false)
  })

  it.each([-0.1, 1.1, NaN, Infinity, -Infinity])('不正な確率 %s では抽選しない', (p) => {
    const random = vi.fn(() => 0.5)
    expect(() => chance(random, p)).toThrow(RangeError)
    expect(random).not.toHaveBeenCalled()
  })

  it('入力順を保ち、配列にある要素を一つ選ぶ', () => {
    const items = Object.freeze(['C', 'A', 'B'])
    expect(pick(() => 0, items)).toBe('C')
    expect(pick(() => 0.5, items)).toBe('A')
    expect(pick(() => belowOne, items)).toBe('B')
  })

  it.each([-1, 1, NaN, Infinity])('注入した生成器の範囲外の値 %s を拒否する', (value) => {
    expect(() => pick(() => value, ['A', 'B'])).toThrow(RangeError)
  })
})

describe('重み付き抽選', () => {
  const items: readonly WeightedOption[] = [
    { key: 'zero-start', weight: 0 },
    { key: 'C', weight: 60 },
    { key: 'zero-middle', weight: 0 },
    { key: 'A', weight: 30 },
    { key: 'B', weight: 10 },
    { key: 'zero-end', weight: 0 },
  ]

  it.each([
    [0, 'C'],
    [0.599, 'C'],
    [0.6, 'A'],
    [0.899, 'A'],
    [0.9, 'B'],
    [belowOne, 'B'],
  ] as const)('乱数 %s では重み0を飛ばし、入力順で %s を選ぶ', (value, expected) => {
    const random = vi.fn(() => value)
    expect(pickWeighted(random, items)?.key).toBe(expected)
    expect(random).toHaveBeenCalledTimes(1)
  })

  it('重みが小数で合計が100でなくても、累積境界で次の候補を選ぶ', () => {
    const options = [{ weight: 0.5 }, { weight: 1.5 }]
    expect(pickWeighted(() => 0.25, options)).toBe(options[1])
  })

  it('0.29 × 100 が29を下回る丸め誤差で前の候補に戻らない', () => {
    const options = [{ weight: 29 }, { weight: 71 }]
    expect(pickWeighted(() => 0.29, options)).toBe(options[1])
  })

  it('非常に小さな重みでも比が同じなら境界の前後を区別できる', () => {
    const options = [{ weight: Number.MIN_VALUE }, { weight: Number.MIN_VALUE }]
    expect(pickWeighted(() => 0.3, options)).toBe(options[0])
    expect(pickWeighted(() => 0.5, options)).toBe(options[1])
  })

  it.each([-1, NaN, Infinity, -Infinity])(
    '後方に不正な重み %s があれば抽選前に拒否する',
    (weight) => {
      const random = vi.fn(() => 0)
      expect(() => pickWeighted(random, [{ weight: 1 }, { weight }])).toThrow(RangeError)
      expect(random).not.toHaveBeenCalled()
    },
  )

  it('重みの合計が有限でない場合は抽選しない', () => {
    const random = vi.fn(() => 0)
    const item = { weight: Number.MAX_VALUE }
    expect(() => pickWeighted(random, [item, item])).toThrow(RangeError)
    expect(random).not.toHaveBeenCalled()
  })
})

describe('乱数を消費する回数', () => {
  it('固定結果、空配列、重みの合計0では一度も消費しない', () => {
    const random = vi.fn(() => 0.5)
    expect(chance(random, 0)).toBe(false)
    expect(chance(random, 1)).toBe(true)
    expect(randomInt(random, 4, 4)).toBe(4)
    expect(pick(random, [])).toBeUndefined()
    expect(pick(random, ['A'])).toBe('A')
    expect(pickWeighted(random, [])).toBeUndefined()
    const zero = { weight: 0 }
    const only = { weight: 1 }
    expect(pickWeighted(random, [zero, zero])).toBeUndefined()
    expect(pickWeighted(random, [zero, only, zero])).toBe(only)
    expect(random).not.toHaveBeenCalled()
  })

  it('結果が変わり得る抽選はそれぞれ1回ずつ消費する', () => {
    const random = vi.fn(() => 0.5)
    randomInt(random, 0, 2)
    chance(random, 0.5)
    pick(random, ['A', 'B'])
    pickWeighted(random, [{ weight: 1 }, { weight: 2 }])
    expect(random).toHaveBeenCalledTimes(4)
  })
})
