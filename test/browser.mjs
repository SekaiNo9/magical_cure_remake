import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdir } from 'node:fs/promises'

const base = 'http://127.0.0.1:' + (process.env.CURE_PORT || 3939) + '/'
const browser = await chromium.launch({ channel: 'chrome' })
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  reducedMotion: 'reduce',
})
const page = await context.newPage()
const errors = []
const requests = []
const run = async (id) =>
  page
    .locator('[data-do="' + id + '"]:visible')
    .first()
    .click()
const snap = async (name) => page.screenshot({ path: 'dist/check/' + name + '.png' })
const axe = async (name) => {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  for (const v of result.violations) errors.push([name, v.id, v.nodes.map((n) => n.failureSummary)])
}
page.setDefaultTimeout(5000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (req) => requests.push(req.url()))
await mkdir('dist/check', { recursive: true })
try {
  await page.addInitScript(() => {
    const Media = window.Audio
    window.Audio = class extends Media {
      constructor(...args) {
        super(...args)
        if (!args.length) window.song = this
      }
    }
  })
  await page.goto(base)
  assert.ok(requests.every((u) => u.startsWith(base) || u.startsWith('blob:') || u.startsWith('data:')))
  assert.equal(await page.locator('#film').isVisible(), false)
  assert.equal(await page.locator('#home button').count(), 3)
  await axe('Trang đầu')
  await snap('title')
  for (const [width, height] of [
    [320, 568],
    [360, 760],
    [390, 844],
    [548, 500],
    [552, 500],
    [768, 1024],
    [1024, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    assert.ok(
      await page.locator('button:visible').evaluateAll((buttons) =>
        buttons.every((b) => {
          const r = b.getBoundingClientRect()
          return (
            r.width >= 44 &&
            r.height >= 44 &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.left >= 0 &&
            r.right <= innerWidth
          )
        }),
      ),
      String(width),
    )
  }
  await run('fresh')
  assert.match(await page.locator('.story-step').innerText(), /Liveshow/)
  await run('skipStory')
  const intro = await page.locator('#film').isVisible()
  if (intro) {
    await page.waitForFunction(() => document.querySelector('video').currentTime > 0, null, { timeout: 12000 })
    await page.keyboard.press('Escape')
  }
  await run('skipStory')
  await run('home')
  await run('guide')
  assert.equal(await page.locator('[data-do=original]').count(), 0)
  await page.locator('[data-do=topic][data-page="4"]').click()
  assert.equal(await page.locator('.manual kbd').first().textContent(), 'J')
  await snap('manual')
  await axe('Sổ tay')
  await page.locator('[data-do=topic][data-page="1"]').click()
  for (let i = 0; i < 9; i++) {
    await page
      .locator('.manual img')
      .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())))
    assert.equal(await page.locator('.entries article').count(), 3)
    assert.match(
      await page.locator('.folio span').textContent(),
      new RegExp('0' + (i + 1) + ' / 09'),
    )
    await page.keyboard.press('ArrowRight')
  }
  await page.keyboard.press('Escape')
  await run('new')
  await run('skipStory')
  if (intro) await run('skip')
  await run('skipStory')
  await run('Yukine')
  await axe('Chọn pet')
  await run('brief')
  await run('skipStory')
  await run('start')
  await page.waitForSelector('#match canvas:visible')

  await page.keyboard.down('d')
  await page.waitForTimeout(420)
  await page.keyboard.up('d')

  await page.mouse.move(390, 278)
  await page.mouse.down()
  await page.waitForTimeout(130)
  await page.mouse.click(390, 278, { button: 'right' })
  await page.mouse.up()
  await page.locator('[data-skill=J]').click()
  await page.waitForTimeout(100)
  assert.equal(await page.locator('[data-skill].ready').count(), 2)
  assert.equal(await page.locator('#fire').count(), 0)
  assert.equal(await page.locator('#skills button').count(), 3)
  await page.keyboard.press('j')
  await page.waitForFunction(() =>
    document.querySelector('[data-skill=J] small').textContent.includes('s'),
  )
  assert.match(await page.locator('[data-skill=K] small').textContent(), /Thiếu \d+ LP/)
  await page.waitForTimeout(350)
  await snap('battle')
  assert.equal(await page.locator('[data-skill].ready').count(), 0)
  await page.keyboard.press('p')
  if (intro) assert.equal(await page.evaluate(() => window.song.paused), true)
  await page.waitForSelector('[data-do=resume]')
  await run('guide')
  await run('close')
  await page.keyboard.press('o')
  if (intro) await page.waitForFunction(() => !window.song.paused && !window.song.loop)
  await run('pause')
  await run('home')
  await page.route('**/packs/scenes.pak.gz', (r) => r.abort())
  await page.reload()
  await run('new')
  await run('skipStory')
  if (intro) await run('skip')
  await run('skipStory')
  await run('brief')
  await run('skipStory')
  await run('start')
  await page.getByText('Không tải được đấu trường.').waitFor()
  await page.unroute('**/packs/scenes.pak.gz')
  await run('start')
  await page.waitForSelector('#match canvas:visible')
  await page.mouse.move(950, 300)
  await page.mouse.wheel(0, 140)
  await page.waitForTimeout(150)
  assert.equal(await page.locator('[data-skill=K].ready').count(), 1)
  await page.keyboard.press('k')
  await page.waitForFunction(() =>
    document.querySelector('[data-skill=K] small').textContent.includes('s'),
  )
  await run('pause')
  await run('home')
  await page.goto(base + '?host')
  await page.waitForSelector('main:not([hidden])')
  await page.evaluate((base) => {
    document.body.replaceChildren()
    window.addEventListener('message', (e) => {
      if (e.data.type !== 'READY') return
      window.ready = { ...e.data, origin: e.origin }
      window.port = e.ports[0]
      port.onmessage = (e) => {
        window.ack = e.data.type
        if (window.ack === 'STATE_SET') window.save = JSON.parse(e.data.value)
        if (window.ack === 'STATE_GET')
          port.postMessage({
            type: 'STATE_VALUE',
            value: JSON.stringify({ level: 1, pet: 'Note' }),
          })
      }
    })
    const frame = document.createElement('iframe')
    frame.sandbox = 'allow-scripts'
    frame.width = '1000'
    frame.height = '620'
    frame.src = base + '#nonce=smoke&parent=' + encodeURIComponent(location.origin)
    document.body.append(frame)
  }, base)
  await page.waitForFunction(() => window.ready)
  assert.deepEqual(await page.evaluate(() => window.ready), {
    type: 'READY',
    releaseId: process.env.GAME_RELEASE_ID || 'magical-cure-local',
    protocolVersion: 1,
    nonce: 'smoke',
    origin: 'null',
  })
  const frame = page.frameLocator('iframe')
  await frame.locator('#playText').filter({ hasText: 'Grass' }).waitFor()
  for (const id of ['new', 'start']) await frame.locator('[data-do="' + id + '"]').click()
  await frame.locator('#match canvas:visible').waitFor()
  await page.evaluate(() => port.postMessage({ type: 'pause' }))
  await page.waitForFunction(() => window.ack === 'PAUSED')
  assert.equal(await frame.locator('main').getAttribute('inert'), '')
  await page.evaluate(() => port.postMessage({ type: 'resume' }))
  await frame.locator('main:not([inert])').waitFor()
  for (const id of ['pause', 'home', 'fresh', 'reset'])
    await frame
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click()
  await page.waitForFunction(() => window.save)
  assert.deepEqual(await page.evaluate(() => window.save), {
    level: 0,
    pet: 'Negi',
    complete: false,
  })
  await page.evaluate(() => port.postMessage({ type: 'dispose' }))
  await frame.locator('main').waitFor({ state: 'hidden' })
  const phone = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 740 },
  })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(base)
  for (const id of [
    'new',
    'skipStory',
    ...(intro ? ['skip'] : []),
    'skipStory',
    'brief',
    'skipStory',
    'start',
  ]) {
    await phone.locator('[data-do="' + id + '"]:visible').tap({ timeout: 3500 })
  }
  await phone.waitForSelector('#pad:visible')
  const pad = await phone.locator('#pad').boundingBox()
  const shield = await phone.locator('[data-skill=J]').boundingBox()
  const session = await phone.context().newCDPSession(phone)
  const touch = (type, touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const left = { x: pad.x + 7, y: pad.y + pad.height / 2, id: 0 }
  await touch('touchStart', [left])
  await phone.waitForTimeout(240)
  await touch('touchStart', [left, { x: shield.x + 20, y: shield.y + 20, id: 1 }])
  await phone.waitForFunction(
    () => document.querySelector('[data-skill=J] small').textContent.includes('s'),
    null,
    { timeout: 3000 },
  )
  await phone.screenshot({ path: 'dist/check/joystick.png' })
  await touch('touchEnd', [])
  assert.equal(await phone.locator('#fire').count(), 0)
  await phone.waitForFunction(
    () => /LP (6[0-3]|5[0-9])\b/.test(document.querySelector('#compact').innerText),
    null,
    { timeout: 3000 },
  )
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [740, 360],
  ]) {
    await phone.setViewportSize({ width, height })
    await phone.waitForTimeout(200)
    assert.ok(
      await phone.evaluate(() => {
        const board = document.querySelector('#match canvas')
        const buttons = [...document.querySelectorAll('#skills button')].map((x) =>
          x.getBoundingClientRect(),
        )
        return (
          board.clientWidth > board.clientHeight &&
          buttons.every(
            (r) =>
              r.width >= 44 &&
              r.height >= 44 &&
              r.top >= 0 &&
              r.bottom <= innerHeight &&
              r.right <= innerWidth &&
              r.left >= 0 &&
              (innerHeight > innerWidth ? r.left === buttons[0].left : r.top === buttons[0].top),
          )
        )
      }),
    )
  }
  await phone.locator('[data-do=pause]').tap()
  await phone.locator('[data-do=resume]').waitFor()
  await phone.close()
  console.log('Kiểm màn hình, sổ tay, trận đấu và iframe xong')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
