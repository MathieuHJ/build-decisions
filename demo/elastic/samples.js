import { decide } from './model.js'

export const samples = [
  ['speed', 'Faster builds'],
  ['new', 'Just changed'],
  ['memory', 'Memory override'],
  ['down', 'Automatic downgrade'],
  ['quiet', 'Set a limit first'],
  ['error', 'Usage unavailable'],
  ['empty', 'No builds yet'],
]

// Two overlapping weeks keep future runs out of the immediate notification.
const dailyRuns = [108, 112, 81, 104, 135, 152, 128, 144, 96]
const productionOffsets = [-51, 19, -7, 37, 5, -18, 54, -5, 9, -29]

function dayOfBuilds(count, day) {
  const cpu = day < 2 ? 14 : day < 7 ? 8 : 30
  const typicalSeconds = { 8: 469, 14: 453, 30: 436 }[cpu]
  return Array.from({ length: count }, (_, index) => {
    const production = index < productionOffsets.length
    const cold = !production && (index + day) % 7 === 0
    const offset = production
      ? productionOffsets[(index + day) % productionOffsets.length]
      : ((index * 73 + day * 131) % 249) - 180 + (cold ? 150 : 0)
    return {
      day,
      cpu,
      seconds: typicalSeconds + offset,
      kind: 'speed',
      target: production ? 'production' : 'preview',
      cache: cold ? 'cold' : 'warm',
    }
  })
}

const history = dailyRuns.flatMap(dayOfBuilds)

function weekEnding(day) {
  return history
    .filter((build) => build.day <= day && day - build.day < 7)
    .map((build) => ({ ...build, daysAgo: day - build.day }))
}

const priorWeek = weekEnding(6)
const measuredWeek = weekEnding(8)
const speed = { from: 8, to: 30, reason: 'long-build-duration' }
const changes = {
  speed,
  new: speed,
  error: speed,
  memory: { from: 8, to: 14, reason: 'high-peak-memory' },
  down: { from: 8, to: 4, reason: 'low-utilization' },
}

export function sample(name = 'speed') {
  const limit = ['memory', 'down'].includes(name) ? 8 : Infinity
  const event = changes[name] ? decide(changes[name], limit) : null
  const measured = name === 'speed' || name === 'error'
  return {
    name,
    limit,
    event,
    rows: name === 'empty' ? [] : measured ? measuredWeek : priorWeek,
    current: event?.next ?? 8,
    age: measured ? '2d ago' : 'Just now',
    unread: event?.notify ?? false,
    error: name === 'error',
    details: false,
    history: false,
    draft: null,
    decision: null,
    changes: [],
  }
}
