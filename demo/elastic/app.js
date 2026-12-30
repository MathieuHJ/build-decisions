import '../assets/dashboard.js'
import { icon } from '../assets/icons.js'
import { applyDecision, limits, limitLabel } from './model.js'
import { sample, samples } from './samples.js'
import * as view from './notice.js'

const $ = (selector) => document.querySelector(selector)
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const notice = $('#notice')
const bell = $('#bell')
const popover = $('#popover')
const undo = []
let state = sample()
let retryTimer
let sequence = []

document.querySelectorAll('[data-icon]').forEach((node) => {
  node.innerHTML = icon(node.dataset.icon)
})
$('#rail').innerHTML = view.navigation()
$('.segments').insertAdjacentHTML(
  'beforeend',
  limits
    .map(
      (limit) => `
  <label>
    <input type="radio" name="size" value="${limit}" aria-label="${limitLabel(limit)}">
    <span>${limit === Infinity ? 'No limit' : limit}</span>
  </label>`
    )
    .join('')
)

function announce(text) {
  $('#say').textContent = text
}

function slide(element, offset = 5) {
  if (reducedMotion.matches) return
  element.animate(
    [
      { transform: `translateY(${offset}px)`, opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 190, easing: 'cubic-bezier(.16,.8,.24,1)' }
  )
}

function renderContext() {
  bell.classList.toggle('unread', state.unread)
  bell.setAttribute('aria-label', state.unread ? 'Notifications, 1 unread' : 'Notifications')
  $('#context').innerHTML = view.context(state)
}

function renderHistory() {
  $('#records').innerHTML = view.records(state)
  $('#records').hidden = !state.history
  $('#history').setAttribute('aria-expanded', state.history)
}

function renderActions() {
  const actions = view.actions(state)
  $('#actions').innerHTML = actions
  $('#actions').hidden = !actions
}

function previewLimit() {
  const { draft } = state
  $('#thumb').style.transform = `translateX(${100 * limits.indexOf(draft)}%)`
  $('#value').textContent = limitLabel(draft)
  $('#capNote').hidden = draft !== 30
  $('#replay').innerHTML = view.estimate(state)
  $('[data-act="save"]').disabled = draft === state.limit
}

function renderEditor() {
  const editing = state.draft !== null
  sequence = []
  $('#editor').hidden = !editing
  $('#edit').setAttribute('aria-expanded', editing)
  $('#value').textContent = limitLabel(state.limit)
  renderActions()
  if (editing) {
    $(`input[value="${state.draft}"]`).checked = true
    previewLimit()
  }
}

function render(focus) {
  const oldHeight = notice.offsetHeight
  renderContext()
  $('#machineSummary').innerHTML = view.summary(state)
  $('#headline').innerHTML = view.headline(state)
  const content = view.body(state)
  $('#body').innerHTML = content
  $('#body').hidden = !content
  renderEditor()
  renderHistory()
  if (!focus) return
  if (!reducedMotion.matches && notice.offsetHeight !== oldHeight) {
    notice.animate([{ height: oldHeight + 'px' }, { height: notice.offsetHeight + 'px' }], {
      duration: 230,
      easing: 'cubic-bezier(.2,.8,.25,1)',
    })
  }
  slide($('#body'))
  $(focus)?.focus({ preventScroll: true })
}

function toggleEditor() {
  state.draft = state.draft === null ? state.limit : null
  renderEditor()
  if (state.draft === null) return $('#edit').focus()
  slide($('#editor'))
  $('input:checked').focus({ preventScroll: true })
  $('#actions').scrollIntoView({
    block: 'nearest',
    behavior: reducedMotion.matches ? 'instant' : 'smooth',
  })
}

function toggleDetails() {
  state.details = !state.details
  $('#method').hidden = !state.details
  $('.method').setAttribute('aria-expanded', state.details)
  if (state.details) slide($('#method'))
  else $('.method').focus()
}

function commit(action) {
  clearTimeout(retryTimer)
  undo.push({ ...state, draft: null })
  state = applyDecision(state, action)
  render('[data-act="undo"]')
  announce(state.decision + '. ' + state.feedback)
}

function retry(button) {
  button.disabled = true
  button.innerHTML = icon('LoaderCircle', 14) + ' Comparing…'
  announce('Comparing builds')
  retryTimer = setTimeout(() => {
    state.error = false
    state.name = 'speed'
    render(state.draft === null ? '.method' : 'input:checked')
    announce('Comparison ready. ' + $('.measures').innerText)
  }, 260)
}

function closeNotifications() {
  bell.setAttribute('aria-expanded', false)
  popover.hidden = true
}

function toggleNotifications() {
  if (!popover.hidden) return closeNotifications()
  const { event, age } = state
  bell.setAttribute('aria-expanded', true)
  popover.innerHTML =
    `<div class="popTitle">Notifications</div>` +
    (event?.notify
      ? `<button data-act="review">${icon('Gauge')}
        <span>storefront · ${event.from} → ${event.next} vCPUs<small>${event.message} ${age}</small></span>
        ${icon('ChevronRight', 14)}</button>`
      : '<p class="popTitle" role="status">No new notifications</p>')
  popover.hidden = false
  slide(popover, -4)
  $('#popover button')?.focus()
}

function markRead() {
  state.unread = false
  renderContext()
  renderActions()
  $('#edit').focus()
}

const actions = {
  rail(button) {
    const rail = $('#rail')
    rail.hidden = !rail.hidden
    button.setAttribute('aria-expanded', !rail.hidden)
  },
  history() {
    state.history = !state.history
    renderHistory()
    if (state.history) slide($('#records'))
  },
  notifications: toggleNotifications,
  review() {
    markRead()
    notice.scrollIntoView({ block: 'nearest' })
    slide(notice)
  },
  details: toggleDetails,
  edit: toggleEditor,
  cancel: toggleEditor,
  save: () => commit('save'),
  back: () => commit('back'),
  keep: () => commit('keep'),
  undo() {
    state = undo.pop()
    render('#edit')
    announce('Previous machine and speed limit restored.')
  },
  dismiss() {
    markRead()
    announce('Notice read. Memory protection remains active.')
  },
  retry,
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-act]')
  if (button !== bell && !popover.contains(event.target)) closeNotifications()
  if (button && !button.disabled) {
    if (button.dataset.act === 'review') closeNotifications()
    actions[button.dataset.act](button)
  }
})

document.addEventListener('focusin', (event) => {
  if (event.target !== bell && !popover.contains(event.target)) closeNotifications()
})

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return
  if (!popover.hidden) {
    closeNotifications()
    bell.focus()
  } else if (state.draft !== null) toggleEditor()
  else if (state.details) toggleDetails()
})

document.addEventListener('sample', ({ detail }) => {
  const selected = samples.find(([name]) => name === (detail || 'speed'))
  if (!selected) return
  clearTimeout(retryTimer)
  closeNotifications()
  state = sample(selected[0])
  undo.length = 0
  $('main').scrollTop = 0
  $('#rail').hidden = false
  $('[data-act="rail"]').setAttribute('aria-expanded', true)
  render()
  announce(selected[1] + ' sample loaded.')
})

function rebound() {
  document.querySelectorAll('.cores i').forEach((cell, i) => {
    const y = i % 2 ? 1 : -1
    const rest = { transform: 'none', backgroundColor: getComputedStyle(cell).backgroundColor }
    const peak = { backgroundColor: '#b9e6ff', transform: `translateY(${y * 5}px) scaleY(1.35)` }
    const settle = { transform: `translateY(${-y}px) scaleY(.8)`, backgroundColor: '#52a8ff' }
    cell.animate(
      reducedMotion.matches
        ? [{ backgroundColor: '#b9e6ff' }, { backgroundColor: '#b9e6ff' }]
        : [rest, peak, settle, rest],
      {
        duration: 620,
        delay: reducedMotion.matches ? 0 : Math.floor(i / 2) * 34,
        easing: 'ease-in-out',
      }
    )
  })
}

$('.segments').addEventListener('change', (event) => {
  state.draft = Number(event.target.value)
  previewLimit()
  if ($('#replay strong')) slide($('#replay strong'), 3)
  if (state.name === 'speed' && state.current === 30) {
    sequence = [...sequence.slice(-4), state.draft]
    if (sequence.join(',') === '8,14,30,14,8') rebound()
  }
})

render()
