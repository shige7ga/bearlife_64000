import type { RunSpec } from '../types/run'

// 乱数列、用途の分け方、抽選での消費規則を変えるときは版も更新する。
export const RANDOM_VERSION = 'splitmix32-v1'
const UINT32_SIZE = 2 ** 32
type Seed = number | RunSpec['seed']

/** 呼ぶたびに 0 以上 1 未満の値を一つ返す。 */
export type Random = () => number

/** 新しい人生の開始時だけ使う。再現するときは記録した seed をそのまま渡す。 */
export function generateSeed(): RunSpec['seed'] {
  const values = new Uint32Array(1)
  globalThis.crypto.getRandomValues(values)
  return String(values[0])
}

function parseSeed(seed: Seed): number {
  const value = typeof seed === 'string' ? Number(seed) : seed
  if (!Number.isInteger(value) || value < 0 || value >= UINT32_SIZE) {
    throw new RangeError('シードは0〜4294967295の整数で指定してください')
  }
  if (typeof seed === 'string' && String(value) !== seed) {
    throw new RangeError('シードは空白、符号、先頭の余分な0を含まない10進表記にしてください')
  }
  return value
}

// Tommy Ettinger の32ビット版 SplitMix の提案を使用。出典と固定入力の例は docs/random.md。
function splitMix32(seed: number): Random {
  let state = seed
  return () => {
    // 次回に引き継ぐのは加算後の32ビットの状態だけ。出力用の値は別に混ぜる。
    state = (state + 0x9e3779b9) >>> 0
    let value = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    value = Math.imul(value ^ (value >>> 15), 0x735a2d97)
    return ((value ^ (value >>> 15)) >>> 0) / UINT32_SIZE
  }
}

export function createRandom(seed: Seed): Random {
  return splitMix32(parseSeed(seed))
}

export function createRandomStreams(seed: Seed) {
  const initial = parseSeed(seed)
  // 最上位ビットを反転し、演出用を状態の周期の半分だけ離れた位置から始める。
  const presentationSeed = (initial ^ 0x80000000) >>> 0
  return { life: splitMix32(initial), presentation: splitMix32(presentationSeed) }
}

// テストなどで外から渡す生成器も同じ範囲に限定する。
function draw(random: Random): number {
  const value = random()
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('乱数は0以上1未満である必要があります')
  }
  return value
}

/** min と max の両端を含む。 */
export function randomInt(random: Random, min: number, max: number): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    throw new RangeError('安全な整数で最小値と最大値を指定し、最小値を最大値以下にしてください')
  }
  const size = max - min + 1
  if (size > UINT32_SIZE) {
    throw new RangeError('整数の候補数は2の32乗以下にしてください')
  }
  if (min === max) return min
  return min + Math.floor(draw(random) * size)
}

export function validateProbability(probability: number): void {
  if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
    throw new RangeError('確率は0以上1以下で指定してください')
  }
}

export function chance(random: Random, probability: number): boolean {
  validateProbability(probability)
  if (probability === 0) return false
  if (probability === 1) return true
  return draw(random) < probability
}

export function pick<T>(random: Random, items: readonly T[]): T | undefined {
  if (items.length === 0) return undefined
  return items[randomInt(random, 0, items.length - 1)]
}

/** 抽選前に設定全体を検査するときも、抽選時と同じ基準を使う。 */
export function summarizeWeights<T extends { readonly weight: number }>(items: readonly T[]) {
  let total = 0
  let positiveCount = 0
  let lastPositive: T | undefined

  // 先に全件を検証し、候補なし・固定結果・不正データでは乱数を進めない。
  for (const item of items) {
    if (!Number.isFinite(item.weight) || item.weight < 0) {
      throw new RangeError('重みは0以上の有限の数値で指定してください')
    }
    if (item.weight === 0) continue
    total += item.weight
    positiveCount++
    lastPositive = item
  }
  if (!Number.isFinite(total)) throw new RangeError('重みの合計が大きすぎます')
  return { total, positiveCount, lastPositive }
}

/** 呼び出し元が決めた順で選び、候補そのものを返す。 */
export function pickWeighted<T extends { readonly weight: number }>(
  random: Random,
  items: readonly T[],
): T | undefined {
  const { total, positiveCount, lastPositive } = summarizeWeights(items)
  if (positiveCount < 2) return lastPositive

  // 乱数に合計を掛けると、境界ちょうどの値が丸めで手前にずれる場合がある。
  const value = draw(random)
  let cumulative = 0
  return items.find(({ weight }) => {
    if (weight === 0) return false
    cumulative += weight
    return value === 0 || cumulative / total > value
  })
}
