const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const server = require('node:child_process').spawn('bun', ['scripts/jam.ts'], {
  env: { ...process.env, PORT: '4716' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const url = 'http://127.0.0.1:4716'
let b
async function run() {
  b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const context = await b.newContext({ viewport: { width: 1440, height: 900 } })
  await context.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()))
  context.setDefaultTimeout(7000)
  context.on('page', (p) => {
    p.on('pageerror', (err) => {
      console.log('ERROR', err.message)
      process.exitCode = 1
    })
    p.on('console', (m) => {
      if (/engraving failed|Cannot change the id|React Router caught/.test(m.text()))
        process.exitCode = 1
      if (/engraving failed|Error:/.test(m.text())) console.log(m.text().slice(0, 250))
    })
  })
  await require('./hero.cjs')(b, url)
  await require('./mobile.cjs')(context, url)
  const p = await context.newPage()
  await p.goto(url + '/')
  await p.locator('.vf-stavenote').first().waitFor()
  await p.screenshot({ path: 'build/home.png' })
  await p.getByRole('button', { name: 'Left', exact: true }).click()
  await p.getByRole('button', { name: 'Mute', exact: true }).click()
  await p.getByRole('button', { name: 'Unmute', exact: true }).click()
  await p.getByRole('button', { name: 'Piano roll', exact: true }).click()
  await p.locator('main canvas').first().waitFor()
  await p.getByLabel('Switch to dark mode').click()
  await p.reload()
  await p.getByLabel('Switch to light mode').waitFor()
  assert.equal(await p.locator('html').getAttribute('data-theme'), 'dark')
  await p.screenshot({ path: 'build/dark.png' })
  await p.getByLabel('Switch to light mode').click()
  await p.goto(url + '/about')
  await p.getByRole('link', { name: 'Keyboard shortcuts' }).click()
  await p.locator('#Keyboard_shortcuts').waitFor()
  await p.goto(url + '/updates/lilypond-support')
  await p.getByText('Open converter').waitFor()
  await p.goto(url + '/library')
  await p.locator('aside h2').waitFor()
  await p.locator('aside').getByRole('button', { name: 'Score', exact: true }).click()
  await p.locator('nav summary').filter({ hasText: 'Key' }).click()
  await p.locator('nav').getByRole('button', { name: 'D', exact: true }).click()
  assert.equal(await p.locator('[role=row]').filter({ hasText: 'Swan Lake' }).count(), 1)
  assert.equal(await p.locator('[role=row]').filter({ hasText: 'Ode to Joy' }).count(), 0)
  await p.locator('nav').getByRole('button', { name: 'D', exact: true }).click()
  await p.locator('nav summary').filter({ hasText: 'Key' }).click()
  const pieces = require('../src/manifest.json')
  for (const piece of pieces) {
    await p.locator('[role=row]').filter({ hasText: piece.title }).first().click()
    await p.locator('aside h2').filter({ hasText: piece.title }).waitFor()
    await p.locator('aside .vf-stavenote').first().waitFor()
  }
  console.log('Engraved previews:', pieces.length)
  await p.screenshot({ path: 'build/library.png' })
  await p.getByRole('button', { name: 'Import', exact: true }).click()
  await p.getByRole('menuitem', { name: 'Music files' }).click()
  await p.locator('input[type=file]').setInputFiles('public/music/songs/swan-lake.mid')
  await p.waitForURL('**/library/files')
  await p.reload()
  await p.locator('aside h2').waitFor()
  console.log('Imported and persisted', await p.locator('aside h2').innerText())
  await p.locator('aside').getByRole('button', { name: 'Play', exact: true }).click()
  await p.waitForURL('**/play?*')
  const countdown = p.getByRole('button', { name: 'Countdown', exact: true })
  await countdown.waitFor()
  const initialCountdown = await countdown.getAttribute('aria-pressed')
  await countdown.click()
  assert.notEqual(await countdown.getAttribute('aria-pressed'), initialCountdown)
  await countdown.click()
  const hands = p.getByRole('group', { name: 'Hands' })
  await hands.getByText('Left').click()
  assert.equal(await hands.getByText('Left').getAttribute('aria-pressed'), 'true')
  await hands.getByText('Both').click()
  await p.getByText('Score', { exact: true }).first().click()
  await p.locator('[aria-label=Score] svg .vf-stavenote').first().waitFor()
  console.log('Score note groups', await p.locator('.vf-stavenote').count())
  await p.getByRole('button', { name: 'Practice', exact: true }).click()
  await p.locator('[aria-label="Practice progress"]').waitFor()
  await p.getByRole('button', { name: 'Next page' }).click()
  await p.waitForTimeout(220)
  await p.getByRole('button', { name: 'Previous page' }).click()
  await p.waitForTimeout(220)
  await p.screenshot({ path: 'build/score.png' })
  await p.setViewportSize({ width: 390, height: 830 })
  await p.waitForTimeout(240)
  await p.screenshot({ path: 'build/phone.png' })
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert(await p.getByRole('button', { name: 'Next page' }).isVisible())
  await p.setViewportSize({ width: 1440, height: 900 })
  console.log('Practice ready', p.url().includes('mode=practice'))
  await p.goto(url + '/lilypond-to-musicxml')
  await p.getByText('Choose files').waitFor()
  await p.screenshot({ path: 'build/converter.png' })
  await p.getByLabel('LilyPond files', { exact: true }).setInputFiles([
    { name: 'main.ly', mimeType: 'text/plain', buffer: Buffer.from('\\include "part.ily"') },
    { name: 'part.ily', mimeType: 'text/plain', buffer: Buffer.from('{ c4 r4 <d f>2 }') },
  ])
  await p.getByText('Convert to MusicXML', { exact: true }).click()
  await p
    .getByText('Download MusicXML')
    .or(p.getByRole('alert'))
    .first()
    .waitFor({ timeout: 40000 })
  if (await p.getByRole('alert').count()) throw Error(await p.getByRole('alert').innerText())
  console.log('Multi-file LilyPond conversion OK')
  await p.getByText('Paste source', { exact: true }).click()
  await p.locator('textarea').fill('{ c4 r4 <d f>2 }')
  await p.getByText('Convert to MusicXML', { exact: true }).click()
  await p.getByText('Add to library').or(p.getByRole('alert')).first().waitFor({ timeout: 40000 })
  if (await p.getByRole('alert').count())
    throw new Error(await p.getByRole('alert').first().innerText())
  await p.getByText('Add to library').click()
  await p.waitForURL('**/song?*')
  await p.getByRole('link', { name: 'Play', exact: true }).waitFor()
  await p.getByRole('button', { name: 'Mute', exact: true }).click()
  await p.getByRole('button', { name: 'Unmute', exact: true }).click()
  await p.getByLabel('Key signature').selectOption('D')
  await p.getByLabel('Transpose up').click()
  await p.screenshot({ path: 'build/editor.png' })
  await p.reload()
  await p.getByLabel('Key signature').waitFor()
  await p.waitForFunction(
    () => document.querySelector('[aria-label="Key signature"]').value === 'D',
  )
  await p.locator('select[aria-label^="Hand"]').first().selectOption('right')
  await p.getByRole('link', { name: 'Play', exact: true }).click()
  await p.waitForURL('**/play?*')
  console.log('LilyPond to MusicXML, library and track editing OK')
  await p.goto(url + '/library')
  await p.getByRole('button', { name: 'Import', exact: true }).click()
  await p.getByRole('menuitem', { name: 'Music files' }).click()
  await p.locator('input[type=file]').setInputFiles({
    name: 'exercise.abc',
    mimeType: 'text/plain',
    buffer: Buffer.from('X:1\nT:exercise\nM:4/4\nL:1/4\nK:C\nC E G z|'),
  })
  await p.waitForURL('**/library/files')
  await p.getByRole('combobox', { name: 'Format', exact: true }).selectOption('abc')
  await p
    .locator('aside h2')
    .getByText('exercise')
    .or(p.locator('aside h2').filter({ hasText: 'exercise' }))
    .first()
    .waitFor()
  console.log('ABC import and format filter passed')
  await p.locator('aside').getByText('Practice', { exact: true }).click()
  await p.getByRole('button', { name: 'Play', exact: true }).click()
  await p.waitForFunction(
    () =>
      Object.keys(localStorage).some(
        (key) =>
          key.startsWith('practice/browser/') && Object.keys(JSON.parse(localStorage[key])).length,
      ),
    null,
    { timeout: 14000 },
  )
  await p.reload()
  await p.getByText(/Bar 1 · Best [0-9]+%/).waitFor()
  await p.goto(url + '/library/files')
  await p.getByLabel('Measures practiced').first().waitFor()
  console.log('Practice result saved and restored')
  const data = require('node:fs')
    .readFileSync('public/music/songs/swan-lake.mid')
    .toString('base64')
  await p.goto(url + '/play?source=base64&id=' + encodeURIComponent(data))
  await p.getByLabel('Song title').fill('Shared exercise')
  await p.getByRole('button', { name: 'Save to library' }).click()
  await p.waitForURL('**/play?source=browser*')
  await p.reload()
  await p.getByText('Shared exercise', { exact: true }).first().waitFor()
  console.log('Shared link saved and reopened')
  await p.goto(url + '/freeplay')
  await p.locator('canvas').first().waitFor()
  await p.screenshot({ path: 'build/jam.png' })
  await p.getByRole('button', { name: 'Jam', exact: true }).click()
  await p.getByText('Start a jam').click()
  await p.getByText('1 connected').waitFor()
  const q = await context.newPage()
  const relayed = []
  q.on('websocket', (s) =>
    s.on('framereceived', (e) => {
      const signal = JSON.parse(e.payload).signal
      if (signal) relayed.push(signal)
    }),
  )
  await q.addInitScript(() => {
    window.notes = []
    for (const method of ['createDataChannel', 'setRemoteDescription']) {
      const original = RTCPeerConnection.prototype[method]
      RTCPeerConnection.prototype[method] = function (...args) {
        const observe = (channel) =>
          channel.addEventListener('message', (e) => window.notes.push(JSON.parse(e.data)))
        if (method === 'setRemoteDescription')
          this.addEventListener('datachannel', (e) => observe(e.channel))
        const result = original.apply(this, args)
        if (method === 'createDataChannel') observe(result)
        return result
      }
    }
  })
  await q.goto(p.url())
  await q.getByText('Join jam').click()
  await p.getByText('2 connected').waitFor()
  await p.locator('canvas').first().focus()
  await p.locator('div[tabindex="-1"]').first().focus()
  await p.keyboard.press('z')
  await p.waitForTimeout(250)
  const received = [...relayed, ...(await q.evaluate(() => window.notes))]
  assert(received.some((n) => n.type === 'down') && received.some((n) => n.type === 'up'))
  console.log('Jam transport', relayed.length ? 'room server' : 'direct')
  await p.getByText('Players (2)').click()
  await p.getByText('Remove Pianist').click()
  await q.getByText('Removed by host').waitFor()
  await q.close()
  await p.getByText('1 connected').waitFor()
  console.log('Jam create, join, relay and exit OK')
}
server.on('error', (e) => {
  console.error(e)
  process.exitCode = 1
})
server.on('exit', (code) => {
  if (code) process.exitCode = 1
})
server.stdout.once('data', () =>
  run()
    .catch((e) => {
      console.error(e)
      process.exitCode = 1
    })
    .finally(async () => {
      await b?.close()
      server.kill()
    }),
)
