const assert = require('node:assert/strict')
module.exports = async function hero(browser, url) {
  const p = await browser.newPage({ viewport: { width: 1360, height: 840 } })
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()))
  p.setDefaultTimeout(7000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => p.getByRole('button', { name, exact: true })
  await p.goto(url + '/play?source=builtin&id=swan-lake.mid')
  await button('Sheet hero').click()
  const canvas = p.locator('[aria-label="Sheet Hero"] canvas')
  await canvas.waitFor()
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(300)
  await p.screenshot({ path: 'build/hero.png' })
  const pixels = async () =>
    canvas.evaluate((el) => {
      const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
      let colored = 0,
        ink = 0
      for (let i = 0; i < data.length; i += 4) {
        if (Math.max(data[i], data[i+1], data[i+2]) >= 245 && Math.min(data[i], data[i+1], data[i+2]) < 220) colored++
        if (data[i + 1] < 50 && data[i + 3] === 255) ink++
      }
      return { colored, ink }
    })
  const before = await pixels()
  assert(before.ink > 1000)
  const setting = async (name) => {
    await button('Sheet hero options').click()
    const control = p.getByRole('switch', { name, exact: true })
    await control.press('Space')
    assert(await control.isChecked())
    await p.keyboard.press('Escape')
    await p.waitForTimeout(220)
  }
  await setting('Dark mode')
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark')
  assert(await canvas.evaluate(el => {
    const data = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
    let black = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 0 && data[i+1] === 0 && data[i+2] === 0) black++
    }
    return data[0] === 121 && black > 200
  }), 'Sheet Hero must use black ink on gray paper')
  await button('Score').click()
  const head = p.locator('[aria-label="Score"] .vf-notehead path').first()
  assert.equal(await head.evaluate(el => getComputedStyle(el).fill), 'rgb(0, 0, 0)')
  assert.equal(await head.evaluate(el=>getComputedStyle(el.closest('[aria-label="Score"]')).backgroundColor), 'rgb(121, 121, 121)')
  await button('Sheet hero').click()
  const mono = await pixels()
  await setting('Colored notes')
  const after = await pixels()
  assert(after.colored > mono.colored + 30, 'Colored notes need visible pitch colors')
  await p.screenshot({ path: 'build/hero-colors.png' })
  await setting('Piano roll below')
  await p.locator('[aria-label="Piano roll"] canvas').waitFor()
  await p.reload()
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark')
  await canvas.waitFor()
  await p.locator('[aria-label="Piano roll"] canvas').waitFor()
  await p.waitForTimeout(250)
  assert((await pixels()).colored > mono.colored)
  await p.screenshot({ path: 'build/hero-split.png' })
  await button('Countdown').click()
  const still = await canvas.evaluate((el) => el.toDataURL())
  await button('Play').click()
  await p.waitForTimeout(680)
  await button('Pause').click()
  assert.notEqual((await canvas.evaluate((el) => el.toDataURL())) === still, true)
  await p.setViewportSize({ width: 390, height: 830 })
  await p.waitForTimeout(300)
  await p.screenshot({ path: 'build/mobile-hero.png' })
  await p.setViewportSize({ width: 1360, height: 840 })
  await button('Score').click()
  const score = p.locator('[aria-label="Score"] svg')
  await score.locator('.vf-notehead path').first().waitFor()
  assert.equal(await score.locator('linearGradient, radialGradient').count(), 0)
  const fills = await score.locator('.vf-notehead path').evaluateAll(paths =>
    new Set(paths.map(path => getComputedStyle(path).fill)).size)
  assert(fills > 1, 'Score should retain distinct solid pitch colors')
  await button('Score options').click()
  await p.getByRole('switch', { name: 'Dark mode' }).press('Space')
  await p.locator('html[data-theme="light"]').waitFor({ state: 'attached' })
  assert.deepEqual(errors, [])
  await p.close()
  console.log('Sheet Hero ink, pitch colors, split view, persisted preferences and playback OK')
}
