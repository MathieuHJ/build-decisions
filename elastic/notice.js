import { icon } from '../assets/icons.js'
import { compare, cost, money, rate, replay } from './model.js'

const duration = (seconds) =>
  `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`

export function navigation() {
  const links = [
    ['Layers', 'Overview'],
    ['Box', 'Deployments'],
    ['Logs', 'Logs', true],
    ['Analytics', 'Analytics'],
    ['Gauge', 'Speed Insights'],
    ['Eye', 'Observability', true],
    ['Shield', 'Firewall', true],
    ['Globe', 'Domains'],
    ['Database', 'Storage'],
    ['Flag', 'Flags'],
    ['Puzzle', 'Integrations'],
    ['SettingsGear', 'Settings'],
  ]
  const items = links.map(
    ([symbol, label, nested]) =>
      `<span ${label === 'Settings' ? 'aria-current="page"' : ''}>
      ${icon(symbol)}${label}${nested ? icon('ChevronRightSmall', 13) : ''}
    </span>`
  )
  return `<div class="team flex">
      <span class="brand">${icon('Layers', 13)}</span>Acme<span class="plan">Pro</span>
    </div>
    <div class="find flex">${icon('MagnifyingGlass', 15)}Find…<kbd>F</kbd></div>
    <nav>${items.join('')}</nav>`
}

export function summary({ name, current }) {
  const size = name === 'empty' ? 'No builds yet' : `${current} vCPUs · ${current * 2} GB`
  return `<div class="flex"><span class="mode">${icon('Gauge')}Elastic</span>${size}</div>
    <span class="secondary">Automatic</span>`
}

export function context({ name, event, age, unread, decision }) {
  const needed = event?.kind === 'need'
  let time = decision && !needed ? 'Now' : age
  if (!decision && name === 'quiet') time = 'Before a change'
  if (!decision && name === 'empty') time = 'Now'
  return `<div class="flex"><span class="glyph">${icon(needed ? 'Shield' : 'Gauge', 17)}</span>
      <b>Elastic</b><span class="slash">/</span><span>storefront</span></div>
    <time>${unread ? '<i class="dot"></i>' : ''}${time}</time>`
}

function cores(count, from, needed) {
  const cells = Array.from({ length: Math.max(count, 14) }, (_, index) => {
    const style = index >= count ? 'off' : index >= from ? 'newCore' : ''
    return `<i class="${style}"></i>`
  })
  return `<span class="cores ${count > 14 ? 'large' : ''} ${needed ? 'override' : ''}" aria-hidden="true">
    ${cells.join('')}</span>`
}

export function headline({ name, event, current, decision, feedback }) {
  if (name === 'empty') return '<h3>Awaiting first build</h3>'
  const needed = event?.kind === 'need'
  const changing = event?.notify && (!decision || needed)
  let reason = 'Elastic can scale down when builds use less capacity.'
  if (name === 'quiet') reason = 'Set a limit before Elastic moves up for speed.'
  if (changing) reason = event.message
  if (decision) reason = feedback
  if (needed) reason = 'Elastic went above the 8 vCPU speed limit to prevent a memory failure.'
  const lead = changing ? `<span>${event.from}</span> ${icon('ArrowRight', 22)} ` : ''
  return `<div class="split">
      <h3>${lead}${current} vCPUs</h3>${cores(current, changing ? event.from : current, needed)}
    </div><p>${reason}</p>`
}

function metric(delta, first, last) {
  return `<div><strong>${delta}</strong>
    <div class="numbers">${first}${icon('ArrowRight', 14)}${last}</div></div>`
}

function comparison({ rows, error, details, event: { from, next } }) {
  if (error)
    return `<div class="warning">
    <b>Usage unavailable</b>
    <p>The rate changed from ${rate(from)} to ${rate(next)} per billable minute. You can still adjust your limit.</p>
    <button class="button small" data-act="retry">Retry</button>
  </div>`

  const measured = compare(rows, from, next)
  if (!measured)
    return `<div class="pending">
    <div class="rate">
      <b>Per billable minute</b><span class="ratio">${(next / from).toFixed(2)}×</span>
      <div class="ratePrices"><span>${rate(from)}</span>${icon('ArrowRight', 19)}${rate(next)}</div>
    </div>
    <p>Waiting for comparable builds to measure time and cost.</p>
  </div>`

  const { before, after } = measured
  return `<div class="compare">
    <div class="measures">
      ${metric(before.seconds - after.seconds + 's faster', duration(before.seconds), duration(after.seconds))}
      ${metric((after.cost / before.cost).toFixed(2) + '× the cost', cost(before.cost), cost(after.cost))}
    </div>
    <button class="method" data-act="details" aria-expanded="${details}" aria-controls="method">
      Median per build · ${before.count + after.count} builds ${icon('Information', 14)}
    </button>
    <div id="method" ${details ? '' : 'hidden'}>
      The last ${before.count} warm production builds before and first ${after.count} after the change.
      Durations include post-build and range from ${before.range.map(duration).join(' to ')} before
      and ${after.range.map(duration).join(' to ')} after. Other changes could affect these times.
      <p>Each build rounds up to a whole minute. At $0.0035 per CPU minute, one billable minute went
      from ${rate(from)} to ${rate(next)}. Costs exclude credits.</p>
    </div>
  </div>`
}

export function body(state) {
  let content = ''
  if (state.decision) {
    content = `<div class="success split">
      <span class="flex">${icon('CheckCircleFill')}<b>${state.decision}</b></span>
      <button class="button small" data-act="undo">Undo</button>
    </div>`
  } else if (state.event?.kind === 'speed') {
    content = comparison(state)
  } else if (state.name === 'empty') {
    content =
      '<p class="reason">No builds in the last 7 days. Set a limit before your first deployment.</p>'
  }
  if (state.event?.kind === 'need')
    content += `<div class="protect">
    <div class="split"><span>Per billable minute</span><b class="flex">${rate(8)} ${icon('ArrowRight', 14)} ${rate(14)}</b></div>
    <div class="split"><span>Peak memory</span><b>15.8 of 16 GB</b></div>
    <div class="split"><span>Available now</span><b>28 GB</b></div>
    </div><p class="reason">Elastic can move back down when memory use falls.</p>`
  return content
}

export function estimate({ rows, draft, error }) {
  if (error) return '<p>Usage unavailable. Try again to compare costs.</p>'
  const { actual, capped, count, changed } = replay(rows, draft)
  if (!count) return '<p>No builds to reprice yet.</p>'
  const original = changed ? `<span>${money(actual)}</span> ${icon('ArrowRight', 16)} ` : ''
  const outcome = changed
    ? `${changed} of ${count} builds repriced`
    : `No change across ${count} builds`
  return `<div class="split"><b>Last 7 days</b><strong>${original}${money(capped)}</strong></div>
    <p>${outcome}. Durations held fixed.</p>`
}

export function actions({ draft, limit, event, decision, unread }) {
  if (draft !== null)
    return `<div class="choices">
    <button class="button" data-act="cancel">Cancel</button>
    <button class="button primary" data-act="save" ${draft === limit ? 'disabled' : ''}>Save Limit</button>
  </div>`
  if (decision) return ''
  if (event?.kind === 'speed')
    return `
    <p class="help">Going back limits speed upgrades to 8 vCPUs. Elastic stays on.</p>
    <div class="choices">
      <button class="button" data-act="back">Go Back to 8</button>
      <button class="button primary" data-act="keep">Keep 30 for Now</button>
    </div>`
  if (event?.kind === 'need' && unread)
    return '<button class="button full" data-act="dismiss">Got It</button>'
  return ''
}

export function records({ name, changes, event, age }) {
  if (name === 'empty') return 'No machine changes yet.'
  const rows = [...changes]
  if (event) {
    const reason =
      { memory: 'High peak memory', down: 'Low utilization' }[name] ?? 'Long build duration'
    rows.push([age, `${event.from} → ${event.next}`, reason])
  }
  const measured = age === '2d ago'
  rows.push(
    [measured ? '7d ago' : '5d ago', '14 → 8', 'Low utilization'],
    [measured ? '9d ago' : '7d ago', '8 → 14', 'Long build duration']
  )
  return rows
    .map(
      ([time, cpus, reason]) =>
        `<div><time>${time}</time><b>${cpus} vCPUs</b><span>${reason}</span></div>`
    )
    .join('')
}
