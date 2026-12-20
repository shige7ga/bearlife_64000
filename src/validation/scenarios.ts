import { trialLifeConfig } from '../data/lifeSimulation'

/** 比較用の差分は検証コマンドから指定したときだけ使う。 */
export function validationScenario(name: string) {
  if (name === 'baseline') return trialLifeConfig
  if (name === 'p16-recovery-1') {
    const { condition } = trialLifeConfig
    return {
      ...trialLifeConfig,
      parameterVersion: `${trialLifeConfig.parameterVersion}+p16-recovery-1`,
      condition: { ...condition, health: { ...condition.health, recovery: 1 } },
    }
  }
  throw new RangeError(`不明な比較設定: ${name}`)
}
