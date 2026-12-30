import { levels } from '../src/rules.js'
import { replay, seeds, introSteps } from './route.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(6000)
const click = (id) =>
  page
    .locator('[data-do="' + id + '"]:visible')
    .first()
    .click()
try {
  await mkdir('dist/check', { recursive: true })
  await page.addInitScript(() => {
    const NativeAudio = window.Audio
    window.Audio = class extends NativeAudio {
      constructor(...args) {
        super(...args)
        if (!args.length) window.music = this
      }
    }
  })
  await page.goto('http://127.0.0.1:' + (process.env.CURE_PORT || 3939) + '/')
  const read = async (n) => {
    for (let i = 0; i < n; i++) {
      await page.locator('.memory img').evaluate((img) => img.decode())
      await click('read')
    }
  }
  await click('new')
  await read(4)
  const intro = await page.locator('#film').isVisible()
  if (intro) await click('skip')
  await read(5)
  await click('Negi')
  await click('brief')
  await read(2)
  // Accelerate the frame clock and replay keyboard input. Seek real music to test its natural ending.
  await page.evaluate(() => {
    const native = window.requestAnimationFrame
    window.requestAnimationFrame = (callback) =>
      window.accelerate ? ((window.render = callback), 1) : native(callback)
  })
  for (let level = 0; level < 3; level++) {
    if (level) {
      await read(4)
      // Grass runs muted, Space audible again.
      await click('audio')
    }
    const { w, inputs } = replay(level, intro)
    assert.equal(w.result, 'won')
    await page.evaluate((seed) => {
      Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
      window.accelerate = true
      window.render = null
      document.querySelector('[data-do=start]').click()
    }, seeds[level])
    await page.waitForFunction(() => window.render !== null, null, { polling: 30 })
    const run = (chunk) =>
      page.evaluate((chunk) => {
        const key = (code, down) =>
          window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
        window.tickTime ??= performance.now() + 1
        for (const { dx, dy, skill } of chunk) {
          key('KeyD', dx > 0)
          key('KeyA', dx < 0)
          key('KeyW', dy < 0)
          key('KeyS', dy > 0)
          if (skill) {
            key(skill === 'Space' ? 'Space' : 'Key' + skill, true)
            key(skill === 'Space' ? 'Space' : 'Key' + skill, false)
          }
          window.tickTime += 101
          window.render(window.tickTime)
        }
      }, chunk)
    const playing = (name) =>
      page.waitForFunction(
        (track) =>
          window.music.dataset.track === track &&
          Boolean(window.music.src) &&
          Number.isFinite(window.music.duration) &&
          !window.music.paused &&
          window.music.currentTime > 0,
        name,
        { polling: 30, timeout: 10000 },
      )
    if (intro) {
      await playing(levels[level].music)
      assert.equal(await page.evaluate(() => window.music.loop), false)
      assert.equal(await page.evaluate(() => window.music.muted), level === 1)
      assert.ok(
        Math.abs((await page.evaluate(() => window.music.duration)) - levels[level].duration) < 0.1,
      )
      // Yield before ten simulated seconds so Chrome advances the real
      // audio clock between chunks and the stalled-stream fallback stays idle.
      for (let i = 0; i < introSteps[level]; i += 50) {
        const before = await page.evaluate(() => window.music.currentTime)
        await run(inputs.slice(i, Math.min(i + 50, introSteps[level])))
        await page.waitForFunction((t) => window.music.currentTime > t, before, { polling: 30 })
      }
      await page.evaluate(() => {
        window.music.currentTime = window.music.duration - 0.15
      })
      await page.waitForFunction(() => window.music.ended, null, { polling: 30 })
    }
    const mark = inputs.length - 22
    await run(inputs.slice(intro ? introSteps[level] : 0, mark))
    await page.screenshot({ path: 'dist/check/boss-' + level + '.png' })
    if (intro) {
      await playing(levels[level].bossMusic)
      assert.equal(await page.evaluate(() => window.music.loop), true)
    }
    await run(inputs.slice(mark))
    const cookie = (await page.context().cookies()).find((c) => c.name === 'magical_cure_v1')
    assert.deepEqual(JSON.parse(decodeURIComponent(cookie.value)), {
      level: Math.min(level + 1, 2),
      pet: 'Negi',
      complete: level === 2,
    })
    await page.evaluate(() => {
      window.accelerate = false
      window.tickTime = null
    })
    const text = await page.locator('#panel h2').textContent()
    console.log(level, text)
    assert.ok(await page.locator('.memory').isVisible())
    if (level === 2) {
      await read(6)
      const roll = page.locator('.roll')
      await roll.waitFor()
      await page.waitForFunction(
        () => document.querySelector('.roll').getAnimations()[0]?.currentTime > 0,
      )
      await click('holdCredits')
      assert.equal(await roll.evaluate((el) => el.getAnimations()[0].playState), 'paused')
      await click('holdCredits')
      await roll.evaluate((el) => el.getAnimations()[0].finish())
      await page.locator('[data-do=credits]').waitFor()
      await click('credits')
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('#panel h2').textContent(), 'Hết')
    }
  }
  await click('home')
  assert.equal(await page.locator('#home').isVisible(), true)
  await page.reload()
  await page.waitForSelector('main:not([hidden])')
  assert.match(await page.locator('#playText').textContent(), /Space/)
  await click('fresh')
  await click('home')
  await click('new')
  assert.match(await page.locator('#panel h2').textContent(), /Space/)
  await page.keyboard.press('Escape')
  await click('fresh')
  await click('reset')
  await click('skipStory')
  if (intro) await click('skip')
  await page.locator('.memory').waitFor()
  await page.reload()
  await page.waitForSelector('main:not([hidden])')
  assert.equal(await page.locator('#playText').textContent(), 'Chơi')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
