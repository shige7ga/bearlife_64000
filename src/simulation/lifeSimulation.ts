import { trialLifeConfig } from '../data/lifeSimulation'
import type { LifeConfig } from '../data/lifeSimulation'
import type { LifeRecord } from '../types/record'
import type { RunSpec, RunVersions } from '../types/run'
import type { LotteryResult } from './eventLottery'
import { INITIAL_RULES_VERSION, startLife } from './initialProfile'
import { RANDOM_VERSION } from './random'
import { advanceLifeSeason } from './season'
import type { LifeSimulation } from './season'

const LIFE_RULES_VERSION = 'life-v4'

function lifeVersions(config: LifeConfig): RunVersions {
  return {
    rules: `${LIFE_RULES_VERSION}+${INITIAL_RULES_VERSION}`,
    parameters: `${config.parameterVersion}+${config.initial.parameterVersion}`,
    events: config.eventVersion,
    regions: config.initial.birthplace.version,
    random: RANDOM_VERSION,
    // 物語・解説の版は画面向けの処理を接続するときに指定する。
    stories: 'unused',
    sceneSelection: 'unused',
    findings: 'unused',
    sources: 'unused',
    cases: 'unused',
  }
}

export function createLifeRun(
  seed: RunSpec['seed'],
  overrides?: RunSpec['overrides'],
  config: LifeConfig = trialLifeConfig,
): RunSpec {
  return { seed, overrides, versions: lifeVersions(config) }
}

export function startSimulation(
  run: RunSpec,
  config: LifeConfig = trialLifeConfig,
): LifeSimulation {
  const expected = lifeVersions(config)
  for (const key of Object.keys(expected) as (keyof RunVersions)[]) {
    if (run.versions?.[key] !== expected[key]) throw new Error(`人生の版が一致しません: ${key}`)
  }

  // 結合した版の一致を確認してから、初期生成に必要な部分を従来の startLife に渡す。
  const initialVersions = {
    ...run.versions,
    rules: INITIAL_RULES_VERSION,
    parameters: config.initial.parameterVersion,
  }
  const { profile, state, forest, random } = startLife(
    { ...run, versions: initialVersions },
    config.initial,
  )
  return {
    config,
    state,
    life: random.life,
    record: { status: '進行中', run, profile, forests: [forest], seasons: [] },
  }
}

/** ゲーム開始時に一度だけ生成し、画面側は返された記録を読む。 */
export function simulateLife(
  run: RunSpec,
  config: LifeConfig = trialLifeConfig,
  observeDraw?: (selection: LotteryResult) => void,
): Extract<LifeRecord, { status: '終了' }> {
  let simulation = startSimulation(run, config)
  while (simulation.record.status === '進行中') {
    simulation = advanceLifeSeason(simulation, false, observeDraw)
  }
  return simulation.record
}
