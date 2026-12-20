export type Histogram = Record<string, number>

export function increment(counts: Histogram, key: string | number, amount = 1) {
  counts[key] = (counts[key] ?? 0) + amount
}

/** 分母と分子も返し、観測がないことを0%と区別する。 */
export function fraction(numerator: number, denominator: number) {
  return { numerator, denominator, rate: denominator === 0 ? null : numerator / denominator }
}

export function distribution(histogram: Histogram) {
  const bins = Object.entries(histogram)
    .map(([value, count]) => ({ value: Number(value), count }))
    .sort((a, b) => a.value - b.value)
  const count = bins.reduce((sum, bin) => sum + bin.count, 0)
  let cumulative = 0
  let lower: number | undefined
  let upper: number | undefined
  for (const bin of bins) {
    cumulative += bin.count
    if (cumulative >= Math.ceil(count / 2)) lower ??= bin.value
    if (cumulative >= Math.floor(count / 2) + 1) {
      upper = bin.value
      break
    }
  }
  return {
    count,
    min: bins[0]?.value ?? null,
    max: bins.at(-1)?.value ?? null,
    mean: count === 0 ? null : bins.reduce((sum, bin) => sum + bin.value * bin.count, 0) / count,
    median: lower === undefined || upper === undefined ? null : (lower + upper) / 2,
    histogram,
  }
}

export function ratioByKey(counts: Histogram, denominator: number, keys = Object.keys(counts)) {
  return Object.fromEntries(keys.map((key) => [key, fraction(counts[key] ?? 0, denominator)]))
}
