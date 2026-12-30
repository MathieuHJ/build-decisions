// Keep ten-thousandths of a dollar as integers until display. A CPU minute costs $0.0035.
const cpuMinute = 35
export const limits = [4, 8, 14, 30, Infinity]
export const limitLabel = (limit) => (limit === Infinity ? 'No limit' : `${limit} vCPUs`)

const reasons = new Map([
  ['long-build-duration', ['speed', 'Elastic moved up to shorten long builds.']],
  ['sustained-high-cpu', ['speed', 'The build used all available CPU for an extended period.']],
  ['oom-failure', ['need', 'The previous build ran out of memory.']],
  ['high-peak-memory', ['need', 'The last build came close to running out of memory.']],
  ['high-peak-disk', ['need', 'The last build nearly filled its disk.']],
  ['enospc-failure', ['need', 'The last build ran out of disk space.']],
  ['build-timeout-failure', ['need', 'The previous build timed out.']],
  ['short-build-duration', ['down', 'Recent builds finished quickly.']],
  ['low-utilization', ['down', 'Recent builds used less capacity.']],
])

function limitedSize(cpu, kind, limit) {
  return kind === 'speed' ? Math.min(cpu, limit) : cpu
}

export function decide({ from, to, reason }, limit = Infinity) {
  const [kind, message] = reasons.get(reason) ?? ['policy', 'Managed by the plan.']
  const next = limitedSize(to, kind, limit)
  const notify = next > from && (kind === 'speed' || kind === 'need')
  return { from, next, kind, message, notify }
}

export function price({ seconds, cpu, kind }, limit = Infinity) {
  return Math.ceil(seconds / 60) * limitedSize(cpu, kind, limit) * cpuMinute
}

export const cost = (units) => '$' + (units / 10000).toFixed(3)
export const money = (units) => '$' + (Math.round(units / 100) / 100).toFixed(2)
export const rate = (cpu) => cost(cpu * cpuMinute)

export function replay(builds, limit) {
  let actual = 0,
    capped = 0,
    count = 0,
    changed = 0
  for (const build of builds) {
    if (build.daysAgo < 0 || build.daysAgo >= 7) continue
    const original = price(build)
    const revised = price(build, limit)
    actual += original
    capped += revised
    count++
    if (revised !== original) changed++
  }
  return { actual, capped, count, changed }
}

function median(values) {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function summarize(builds) {
  const times = builds.map((build) => build.seconds)
  return {
    seconds: median(times),
    cost: median(builds.map((build) => price(build))),
    count: builds.length,
    range: [Math.min(...times), Math.max(...times)],
  }
}

// History runs oldest first. Compare the closest warm production builds on each side.
export function compare(builds, from, to) {
  const matched = builds.filter((build) => build.cache === 'warm' && build.target === 'production')
  const before = matched.filter((build) => build.cpu === from).slice(-20)
  const after = matched.filter((build) => build.cpu === to).slice(0, 20)
  if (!before.length || !after.length) return null
  return { before: summarize(before), after: summarize(after) }
}
