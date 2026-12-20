import { parseArgs } from 'node:util'
import { createServer } from 'vite'

let server
try {
  const { values } = parseArgs({
    options: {
      trials: { type: 'string', default: '10000' },
      'start-seed': { type: 'string', default: '0' },
      scenario: { type: 'string', default: 'baseline' },
      json: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  if (values.help) {
    console.log(
      'npm run sim:validate -- [--trials 10000] [--start-seed 0] [--scenario baseline|p16-recovery-1] [--json]',
    )
  } else {
    server = await createServer({
      configFile: false,
      appType: 'custom',
      logLevel: 'error',
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, ws: false, watch: null },
    })
    const { validatePopulation } = await server.ssrLoadModule('/src/validation/population.ts')
    const { validationScenario } = await server.ssrLoadModule('/src/validation/scenarios.ts')
    for (const value of [values.trials, values['start-seed']]) {
      if (!/^(0|[1-9]\d*)$/.test(value))
        throw new RangeError('試行回数と開始シードは10進整数で指定してください')
    }
    const result = validatePopulation(
      {
        trials: Number(values.trials),
        startSeed: Number(values['start-seed']),
      },
      validationScenario(values.scenario),
    )
    if (values.json) {
      console.log(JSON.stringify(result, null, 2))
    } else {
      const { count, mean, median } = result.survival.durationAtDeath
      const percent = (ratio) =>
        ratio.rate === null ? '算出不可' : (100 * ratio.rate).toFixed(2) + '%'
      console.log(
        `検証 ${result.lives}/${result.range.trials}頭（シード ${result.range.startSeed}〜${result.range.lastSeed}）`,
      )
      console.log(
        `死亡 ${count}頭、平均 ${mean?.toFixed(2) ?? '算出不可'}季、中央値 ${median ?? '算出不可'}季、安全上限 ${result.survival.safetyLimits.numerator}頭`,
      )
      console.log(
        `独立時点到達 ${percent(result.survival.reachedIndependence)}、捕獲 ${percent(result.encounters.captures.experienced)}、入園 ${percent(result.encounters.zooEntries.experienced)}`,
      )
      console.log(
        `文章のフォールバック ${percent(result.presentation.fallbackAll)}、異常 ${result.anomalies.flaggedLives}頭`,
      )
      if (result.anomalies.flaggedLives) {
        console.error(
          JSON.stringify({ versions: result.versions, anomalies: result.anomalies }, null, 2),
        )
      }
    }
    if (result.anomalies.flaggedLives) process.exitCode = 1
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
} finally {
  await server?.close()
}
