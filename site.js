import { icon } from './assets/icons.js'
import { samples } from './elastic/samples.js'

const frame = document.querySelector('iframe')
const picker = document.querySelector('#samples')
const later = document.querySelector('#later')
const reset = document.querySelector('#reset')

document.querySelectorAll('[data-icon]').forEach((node) => {
  node.innerHTML = icon(node.dataset.icon, 16)
})

function loadSample(id) {
  picker.value = id
  later.hidden = id !== 'new'
  frame.contentDocument.dispatchEvent(new CustomEvent('sample', { detail: id }))
}

picker.replaceChildren(...samples.map(([id, label]) => new Option(label, id)))
picker.addEventListener('change', () => loadSample(picker.value))
later.addEventListener('click', () => {
  loadSample('speed')
  picker.focus()
})
reset.addEventListener('click', () => loadSample('speed'))

// A document can finish parsing before the frame's modules install their listeners.
if (
  frame.contentDocument.readyState === 'complete' &&
  frame.contentDocument.URL !== 'about:blank'
) {
  picker.disabled = false
}
frame.addEventListener('load', () => {
  picker.disabled = false
})
