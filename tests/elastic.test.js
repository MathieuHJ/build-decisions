import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyDecision,
  compare,
  cost,
  decide,
  limitLabel,
  limits,
  money,
  price,
  rate,
  replay,
} from '../demo/elastic/model.js'
import { sample } from '../demo/elastic/samples.js'

test('round each build up to the next whole minute before multiplying by CPU count', () => {
  assert.equal(price({ seconds: 60, cpu: 1 }), 35)
  assert.deepEqual(
    [0, 1, 59, 60, 61, 120, 121].map((seconds) => price({ seconds, cpu: 8 })),
    [0, 280, 280, 280, 560, 560, 840]
  )
  assert.deepEqual([4, 8, 14, 30].map(rate), ['$0.014', '$0.028', '$0.049', '$0.105'])
})

test('display build costs to three decimals and round only the final weekly total to cents', () => {
  const builds = Array(3).fill({ seconds: 1, cpu: 4, daysAgo: 0 })
  assert.equal(cost(price(builds[0])), '$0.014')
  assert.equal(money(replay(builds).actual), '$0.04')
  assert.equal(money(10049), '$1.00')
  assert.equal(money(10050), '$1.01')
})

test('replay changes speed builds only and excludes rows outside the last seven days', () => {
  const build = { seconds: 61, cpu: 30, daysAgo: 6, kind: 'speed' }
  const rows = [
    build,
    { ...build, kind: 'need' },
    { ...build, daysAgo: 7 },
    { ...build, daysAgo: -1 },
  ]
  assert.deepEqual(replay(rows, 8), { actual: 4200, capped: 2660, count: 2, changed: 1 })
  assert.deepEqual(replay([], 4), { actual: 0, capped: 0, count: 0, changed: 0 })
  assert.equal(build.cpu, 30)
})

test('a speed ceiling limits upgrades, including future sizes, without spurious notices', () => {
  assert.deepEqual(limits, [4, 8, 14, 30, Infinity])
  assert.equal(limitLabel(Infinity), 'No limit')
  for (const reason of ['long-build-duration', 'sustained-high-cpu']) {
    const change = { from: 8, to: 48, reason }
    assert.deepEqual(
      limits.map((limit) => decide(change, limit).next),
      [4, 8, 14, 30, 48]
    )
    assert.equal(decide(change, 8).notify, false)
    assert.equal(decide(change, 14).notify, true)
  }
})

test('memory, disk and timeout protection can exceed the speed ceiling', () => {
  for (const reason of [
    'oom-failure',
    'high-peak-memory',
    'high-peak-disk',
    'enospc-failure',
    'build-timeout-failure',
  ]) {
    const change = decide({ from: 8, to: 14, reason }, 4)
    assert.equal(change.kind, 'need')
    assert.equal(change.next, 14)
    assert.equal(change.notify, true)
    assert.equal(price({ cpu: change.next, seconds: 121, kind: change.kind }, 4), 1470)
  }
})

test('automatic reductions and plan decisions stay quiet', () => {
  for (const reason of ['short-build-duration', 'low-utilization']) {
    const change = decide({ from: 14, to: 8, reason }, 4)
    assert.equal(change.next, 8)
    assert.equal(change.notify, false)
  }
  const policy = decide({ from: 8, to: 14, reason: 'plan-floor' }, 4)
  assert.equal(policy.next, 14)
  assert.equal(policy.notify, false)
})

test('the immediate sample has no future builds or comparison', () => {
  const rows = sample('new').rows
  assert.equal(compare(rows, 8, 30), null)
  assert.deepEqual(replay(rows, 8), { actual: 2113580, capped: 1766240, count: 820, changed: 220 })
  assert.deepEqual(sample('quiet').rows, rows)
})

test('time and price use paired groups of 20 warm production builds, unlike weekly spend', () => {
  const { rows } = sample()
  const { before, after } = compare(rows, 8, 30)
  assert.deepEqual(before, { count: 20, seconds: 469, cost: 2240, range: [418, 523] })
  assert.deepEqual(after, { count: 20, seconds: 436, cost: 8400, range: [385, 490] })
  assert.equal(after.cost / before.cost, 3.75)
  assert.deepEqual(replay(rows, 8), { actual: 3123820, capped: 1788640, count: 840, changed: 240 })
  assert.deepEqual(
    limits.map((limit) => money(replay(rows, limit).capped)),
    ['$89.43', '$178.86', '$215.28', '$312.38', '$312.38']
  )
})

test('saving a ceiling preserves protection, and keeping a machine sets no new ceiling', () => {
  const protectedState = sample('memory')
  const saved = applyDecision({ ...protectedState, draft: 4 }, 'save')
  assert.equal(saved.limit, 4)
  assert.equal(saved.current, 14)
  assert.deepEqual(saved.changes, [])
  assert.equal(protectedState.limit, 8)
  const original = sample()
  assert.equal(applyDecision(original, 'keep').limit, Infinity)
  const back = applyDecision(original, 'back')
  assert.equal(back.current, 8)
  assert.equal(back.limit, 8)
  assert.equal(back.changes.length, 1)
  assert.equal(original.current, 30)
  assert.equal(original.changes.length, 0)
})
