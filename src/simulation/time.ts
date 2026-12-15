import type { GrowthConfig } from '../data/growth'
import type { BearState } from '../types/bear'
import type { GrowthStage, Season, Sex } from '../types/common'
import type { AnnualEnvironment } from '../types/environment'
import type { EventConditionFields, NumericRange } from '../types/event'

// t = 0 は誕生した冬。年齢と季節で同じ一巡の長さを使う。
const seasons: readonly Season[] = ['冬', '春', '夏', '秋']

function validateInteger(value: number, name: string) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name}は0以上の安全な整数で指定してください`)
  }
}

export function getAge(t: number): number {
  validateInteger(t, '経過季節数')
  return Math.floor(t / seasons.length)
}

export function getSeason(t: number): Season {
  validateInteger(t, '経過季節数')
  return seasons[t % seasons.length]
}

/** 春から翌冬まで同じ春を指す。誕生した冬に前年度はない。 */
export function getEnvironmentSpringT(t: number): AnnualEnvironment['springT'] | undefined {
  validateInteger(t, '経過季節数')
  if (t === 0) return undefined
  return t - ((t - 1) % seasons.length)
}

/** 今季の処理と記録を済ませ、生存して次季へ進むときに一度だけ呼ぶ。 */
export function advanceSeason(state: BearState): BearState {
  validateInteger(state.t, '経過季節数')
  if (state.t === Number.MAX_SAFE_INTEGER) {
    throw new RangeError('次の経過季節数が安全な整数の範囲を超えます')
  }
  return { ...state, t: state.t + 1 }
}

function validateGrowthConfig(config: GrowthConfig) {
  if (!config?.maturityAge) throw new TypeError('成長段階の設定と雌雄の成熟年齢が必要です')
  const { nursingEndT, independenceT, maturityAge, seniorAge } = config
  validateInteger(nursingEndT, '授乳期間の最終季節')
  validateInteger(independenceT, '独り立ちの季節')
  validateInteger(seniorAge, '高齢期の開始年齢')
  if (independenceT <= 1 || nursingEndT >= independenceT) {
    throw new RangeError('独り立ちは最初の春と授乳期間の終了より後に設定してください')
  }
  if (!Number.isSafeInteger(seniorAge * seasons.length)) {
    throw new RangeError('高齢期の開始時点が経過季節数の範囲を超えます')
  }
  for (const age of [maturityAge.オス, maturityAge.メス]) {
    validateInteger(age, '成熟年齢')
    // 独り立ちの翌季は若齢期。成熟はその後の冬から。
    if (age * seasons.length <= independenceT + 1 || age >= seniorAge) {
      throw new RangeError('独り立ち、若齢期、成熟、高齢期の順になるように設定してください')
    }
  }
}

export function getGrowthStage(t: number, sex: Sex, config: GrowthConfig): GrowthStage {
  const age = getAge(t)
  validateGrowthConfig(config)
  if (sex !== 'オス' && sex !== 'メス') throw new RangeError('性別が不正です')

  if (t === 0) return '新生児期'
  if (t < config.independenceT) return '母に依存する時期'
  if (t === config.independenceT) return '独り立ち'
  if (age < config.maturityAge[sex]) return '若齢期'
  if (age < config.seniorAge) return '成獣期'
  return '高齢期'
}

/** 判定時にだけ作る時間情報。実際の授乳、子別れ、冬眠はここでは判定しない。 */
export function getTimeInfo(t: number, sex: Sex, config: GrowthConfig) {
  const stage = getGrowthStage(t, sex, config)
  return {
    age: getAge(t),
    season: getSeason(t),
    springT: getEnvironmentSpringT(t),
    stage,
    isBirth: stage === '新生児期',
    isNursingPeriod: t <= config.nursingEndT,
    isIndependence: stage === '独り立ち',
    isMature: stage === '成獣期' || stage === '高齢期',
    isSenior: stage === '高齢期',
  }
}

/** 満年齢を数値化済みの境界と照合する。P番号の参照解決は呼び出し元が担当する。 */
export function matchesAgeRange(age: number, range: NumericRange): boolean {
  validateInteger(age, '満年齢')
  const { gte, lt } = range
  if (gte === undefined && lt === undefined) throw new RangeError('年齢の境界が必要です')
  if (
    (gte !== undefined && typeof gte !== 'number') ||
    (lt !== undefined && typeof lt !== 'number')
  ) {
    throw new TypeError('年齢の境界はパラメーター参照を数値に解決してから指定してください')
  }
  if (gte !== undefined) validateInteger(gte, '年齢の下限')
  if (lt !== undefined) validateInteger(lt, '年齢の上限')
  if (gte !== undefined && lt !== undefined && gte >= lt) {
    throw new RangeError('年齢の下限は上限未満にしてください')
  }
  return (gte === undefined || age >= gte) && (lt === undefined || age < lt)
}

/** 時間に関する3項目だけを照合する。項目間はAND、各リスト内はOR。 */
export function matchesTimeFields(
  time: ReturnType<typeof getTimeInfo>,
  fields: Pick<EventConditionFields, 'age' | 'season' | 'stage'>,
): boolean {
  if (fields.age !== undefined && !matchesAgeRange(time.age, fields.age)) return false
  if (fields.season !== undefined && !fields.season.includes(time.season)) return false
  return fields.stage === undefined || fields.stage.includes(time.stage)
}
