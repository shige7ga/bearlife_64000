import type { LifeConfig } from '../data/lifeSimulation'
import { settleForest, updateEnvironment } from './environment'
import type { Random } from './random'
import { recordEvent, recordInternal } from './seasonHistory'
import type { SeasonProgress } from './seasonHistory'
import { getTimeInfo } from './time'

function nurse(input: SeasonProgress) {
  return recordEvent(input, input, '節目', {
    eventId: 'E03',
    routeKey: 'nursing',
    result: { key: 'nursed' },
  })
}

/** 初期プロフィールと初期点に含まれる内容を記録する。抽選や加点はしない。 */
export function recordBirth(input: SeasonProgress): SeasonProgress {
  const { sex, birthForestId, litterSize } = input.profile
  const birth = recordEvent(input, input, '開始', {
    eventId: 'E01',
    routeKey: 'start',
    result: { key: 'born', details: { sex, birthForestId } },
  })
  const family = recordEvent(birth, birth, '開始', {
    eventId: 'E02',
    routeKey: 'family',
    result: { key: 'introduced', details: { litterSize, siblings: litterSize - 1 } },
  })
  return input.state.mother === '同行中' ? nurse(family) : family
}

export function applyMilestones(
  life: Random,
  input: SeasonProgress,
  config: LifeConfig,
  wasWild: boolean,
): SeasonProgress {
  const { state, profile, growth } = input
  const time = getTimeInfo(state.t, profile.sex, growth)
  const wild = state.location.kind === '野生'
  let current = input
  if (wild && state.mother === '同行中') {
    if (time.season === '春' && wasWild) {
      current = recordEvent(current, current, '節目', {
        eventId: 'E04',
        routeKey: 'spring',
        result: { key: 'emerged' },
      })
    }
    if (time.isNursingPeriod) current = nurse(current)
    if (time.isIndependence) {
      current = recordEvent(
        current,
        { ...current, state: { ...state, mother: '通常の子別れ済み' } },
        '節目',
        {
          eventId: 'E11',
          routeKey: 'independence',
          result: { key: 'separated' },
        },
      )
    }
  }

  if (time.season === '春') {
    const settlement = settleForest(life, current, config.environment, config.initial)
    if (settlement) {
      const far = settlement.state.settlement === '遠くに定着'
      current = recordEvent(current, { ...current, ...settlement }, '節目', {
        eventId: far ? 'E12' : 'E13',
        routeKey: 'settle',
        result: { key: far ? 'far' : 'near', details: { forestId: settlement.forest.id } },
      })
    }
    const environment = updateEnvironment(life, current, config.environment)
    current = recordInternal(current, { ...current, ...environment }, '節目', '環境更新')
  }
  if (wild && time.season === '冬') {
    current = recordEvent(current, current, '節目', {
      eventId: 'E10',
      routeKey: 'winter',
      result: { key: 'denned' },
    })
  }
  return current
}
