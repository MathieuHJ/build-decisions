import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium, webkit } from 'playwright'
import { preview } from './serve.js'

const engine = process.env.BROWSER === 'webkit' ? webkit : chromium
let browser, site

before(async () => {
  site = await preview()
  browser = await engine.launch()
})

after(async () => {
  await browser?.close()
  site?.server.close()
})

async function checkLayout(frame, selector) {
  const clipped = await frame
    .locator(selector)
    .evaluateAll((nodes) =>
      nodes
        .filter((node) => node.offsetWidth && node.scrollWidth > node.clientWidth + 1)
        .map((node) => node.id || node.outerHTML.slice(0, 60))
    )
  assert.deepEqual(clipped, [])
}

async function elastic(page) {
  const frame = page.frameLocator('#machine iframe')
  const sample = (value) => page.selectOption('#samples', value)
  const act = (name) => frame.locator(`[data-act="${name}"]`).click()
  const check = async (selector, expected) =>
    assert.match(await frame.locator(selector).innerText(), expected)
  const layout = () =>
    checkLayout(
      frame,
      '#app, main, #notice, #context, .measures, .choices, button, #editor, #records'
    )

  await check('#notice', /33s faster/)
  await check('#notice', /3\.75× the cost/)
  assert.equal(await frame.locator('#samples, #demo, [data-act="measure"]').count(), 0)
  await layout()
  await frame.locator('.method').press('Enter')
  await check('#method', /\$0.0035 per CPU minute/)
  await page.keyboard.press('Escape')
  assert.ok(await frame.locator('#method').isHidden())

  await frame.locator('#edit').press('Enter')
  assert.ok(await frame.getByRole('button', { name: 'Save Limit' }).isDisabled())
  await page.keyboard.press('ArrowLeft')
  await check('#capNote', /today’s maximum/)
  await page.keyboard.press('ArrowLeft')
  await check('#replay', /\$215.28/)
  await page.keyboard.press('ArrowLeft')
  await check('#replay', /\$312.38\s+\$178.86/)
  await layout()
  await act('save')
  await check('#machineSummary', /8 vCPUs/)
  await act('undo')
  await check('#machineSummary', /30 vCPUs/)
  await act('back')
  await act('history')
  await check('#records', /30 → 8 vCPUs/)
  await act('undo')
  await act('keep')
  await check('#value', /No limit/)

  await sample('memory')
  await act('edit')
  await page.keyboard.press('ArrowLeft')
  await act('save')
  await check('#value', /4 vCPUs/)
  await check('#machineSummary', /14 vCPUs/)
  await check('#notice', /15.8 of 16 GB/)
  await layout()
  await sample('down')
  await act('notifications')
  await check('#popover', /No new notifications/)
  await page.keyboard.press('Escape')
  await sample('empty')
  await act('edit')
  await check('#replay', /No builds to reprice/)
  await sample('quiet')
  await act('edit')
  await frame.locator('input[value="8"]').check()
  await check('#replay', /220 of 820 builds repriced/)
  await sample('new')
  await check('.ratio', /3\.75×/)
  await check('.ratePrices', /\$0.028\s+\$0.105/)
  assert.equal(await frame.locator('.measures').count(), 0)
  await page.locator('#later').press('Enter')
  await check('#context', /2d ago/)
  await check('#body', /40 builds/)
  await sample('error')
  await act('retry')
  await frame.locator('.measures').waitFor()
  await page.click('#reset')
  await act('notifications')
  await act('review')
  assert.equal(await frame.locator('#bell').getAttribute('aria-label'), 'Notifications')
  await layout()
}

for (const [width, height] of [
  [390, 844],
  [1360, 900],
]) {
  test(`${engine.name()} at ${width}px`, async (t) => {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: width === 390 ? 'reduce' : 'no-preference',
      hasTouch: width === 390,
    })
    t.after(() => page.close())
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('response', (response) => {
      if (!response.ok()) errors.push(response.url())
    })
    await page.route('**/*', (route) => {
      const url = route.request().url()
      if (url.startsWith(site.url)) return route.continue()
      errors.push(url)
      return route.abort()
    })
    await page.goto(site.url)
    await page.evaluate(() => document.fonts.ready)
    await checkLayout(page, 'html, header, .toolbar, .controls')
    await elastic(page)
    await page.locator('#notes').press('Enter')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'elastic-notes')
    await page.locator('footer > a').press('Enter')
    assert.equal(await page.evaluate(() => scrollY), 0)
    assert.deepEqual(errors, [])
  })
}
