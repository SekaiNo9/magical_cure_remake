import { Progress } from './progress.js'
import { drawMob, getSpriteDataUrl, hasSprite, prepareSprites } from './pixel-art.js'
import { getBossDataUrl, prepareBossArt } from './boss-art.js'
import { drawMiku, prepareMiku } from './miku.js'
import { loadChunkedVideo, loadPack, releaseAllAssets } from './asset-pack.js'
import { paintTitle } from './title.js'
import { chapters, storyScene, liveChapter } from './chapters.js'
import { credits, startRoll } from './credits.js'
import { manual, pageCount } from './handbook.js'
import { World } from './world.js'
import { Input } from './input.js'
import { View } from './view.js'
import { Sound } from './sound.js'
import { connect } from './embed.js'
import { levels, pets, petName } from './rules.js'

const $ = (selector) => document.querySelector(selector)
function btn(id, text, icon = '', primary = false) {
  return (
    '<button data-do="' +
    id +
    '" class="' +
    (primary ? 'primary' : '') +
    '">' +
    (icon ? '<svg><use href="#' + icon + '"/></svg>' : '') +
    text +
    '</button>'
  )
}
const back = btn('home', 'Trang đầu', 'back')
const book = btn('guide', 'Sổ tay', 'book')
const canvas = $('#match canvas')
const video = $('video')

class Game {
  constructor() {
    this.view = new View(canvas)
    this.input = new Input(canvas, () => this.active)
    this.sound = new Sound(video)
    this.pet = 'Negi'
    this.level = 0
    this.epoch = 0
    this.last = 0
    this.elapsed = 0
    this.hostPaused = false
    this.disposed = false
    this.resetRunStats()
    this.progress = new Progress(() => this.updateMenu())
    this.progress.init()
    $('[data-do=screen]').hidden = !document.fullscreenEnabled || window !== parent
    document.addEventListener('fullscreenchange', () => {
      const b = $('[data-do=screen]')
      b.title = b.ariaLabel = document.fullscreenElement ? 'Thoát toàn màn hình' : 'Toàn màn hình'
    })
    document.addEventListener('click', (e) => {
      const b = e.target.closest('button')
      if (!b || this.disposed || this.hostPaused) return
      this.sound.unlock()
      if (b.dataset.skill) {
        if (this.active) canvas.focus({ preventScroll: true })
        return
      }
      this.action(b.dataset.do, b)
    })
    document.addEventListener('keydown', (e) => {
      if (
        this.hostPaused ||
        e.repeat ||
        e.isComposing ||
        this.disposed ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      )
        return
      if (this.active && ['Escape', 'KeyP'].includes(e.code)) this.pause()
      else if (this.state === 'pause' && ['Escape', 'KeyO'].includes(e.code)) this.run()
      else if (this.state === 'guide' && ['ArrowLeft', 'ArrowRight', 'Escape'].includes(e.code)) {
        e.preventDefault()
        this.action(e.code === 'Escape' ? 'close' : e.code === 'ArrowLeft' ? 'prev' : 'nextPage')
      } else if (this.state === 'story') {
        if (e.code === 'Escape') this.storyEnd()
        else if (e.code === 'ArrowRight') this.action('read')
        else if (e.code === 'ArrowLeft') this.action('previous')
      } else if (e.code === 'Escape' && this.state === 'intro') this.opening()
      else if (e.code === 'Escape' && this.state === 'credits') this.endingSummary()
      else if (e.code === 'Escape' && ['pet', 'confirm', 'brief'].includes(this.state)) this.home()
    })
    matchMedia('(orientation:portrait)').addEventListener('change', () => this.input.reset())
    window.addEventListener('blur', () => {
      if (this.active) this.pause()
    })
    document.addEventListener('visibilitychange', () => {
      this.syncRoll()
      if (document.hidden) {
        if (this.active) this.pause()
        this.sound.pause(true)
      } else if (!this.hostPaused && !this.disposed && !this.userPaused) {
        this.sound.pause(false)
        this.cover()
      }
    })
    video.onended = () => {
      if (this.state === 'intro') this.opening()
    }
    video.ontimeupdate = () => ($('#concert').hidden = video.currentTime > 6)
    video.onerror = () => {
      if (this.state === 'intro') {
        this.opening()
        this.notify('Không mở được phim. Bạn vẫn có thể chơi.')
      }
    }
    this.home()
    this.paintSprites(document)
    this.frame = (now) => {
      if (this.disposed || this.hostPaused) return
      if (this.active) {
        this.elapsed += Math.min(0.1, (now - this.last) / 1000)
        while (this.elapsed >= 1 / 60) {
          this.world.step(1 / 60, this.input.read())
          this.elapsed -= 1 / 60
        }
        this.view.draw(this.world)
        if (this.world.result) this.finish()
      }
      this.last = now
      if (this.active) this.raf = requestAnimationFrame(this.frame)
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() => connect((type) => this.host(type), this.progress)),
    )
  }
  get userPaused() {
    return this.state === 'pause' || (this.state === 'guide' && this.returnTo === 'pause')
  }
  get active() {
    return this.state === 'battle' && !this.hostPaused && !this.disposed
  }
  host(type) {
    if (type === 'dispose') {
      this.stopCredits()
      this.disposed = true
      this.epoch++
      cancelAnimationFrame(this.raf)
      this.input.reset()
      this.sound.pause(true)
      this.sound.ctx?.close()
      this.releaseIntroVideo()
      releaseAllAssets()
      $('main').hidden = true
    } else if (type === 'pause') {
      this.hostPaused = true
      this.syncRoll()
      cancelAnimationFrame(this.raf)
      this.input.reset()
      this.sound.pause(true)
      $('main').inert = true
    } else if (type === 'resume' && this.hostPaused) {
      this.hostPaused = false
      this.syncRoll()
      $('main').inert = false
      if (this.state === 'battle') this.run()
      else if (!this.userPaused) {
        this.sound.pause(false)
        this.cover()
      }
    }
  }
  show(state, content = '', over = false) {
    this.epoch++
    cancelAnimationFrame(this.coverFrame)
    cancelAnimationFrame(this.raf)
    this.stopCredits()
    this.theme(
      state === 'home' || state === 'confirm' || (state === 'guide' && this.returnTo === 'home')
        ? this.progress.data.level
        : this.level,
    )
    this.state = state
    $('main').dataset.screen = state
    this.input.reset()
    $('#home').hidden = state !== 'home'
    $('#film').hidden = state !== 'intro'
    $('#match').hidden = !over && state !== 'battle'
    $('#match').inert = state !== 'battle'
    $('#skills').hidden = state !== 'battle'
    $('[data-do=pause]').hidden = state !== 'battle'
    $('main').classList.toggle('playing', state === 'battle')
    $('nav').hidden = state === 'intro'
    const panel = $('#panel')
    panel.hidden = !content
    panel.innerHTML = content
      ? '<div class="card ' + (state === 'guide' ? 'manual' : '') + '">' + content + '</div>'
      : ''
    panel.scrollTop = 0
    if (content)
      ($('#panel .primary') || $('#panel button:not(:disabled)'))?.focus({ preventScroll: true })
    $('#status').textContent = ''
    if (content) this.paintSprites(panel)
  }
  notify(text) {
    clearTimeout(this.timer)
    $('#status').textContent = text
    this.timer = setTimeout(() => ($('#status').textContent = ''), 2600)
  }
  releaseIntroVideo() {
    if (this.introVideo) {
      this.introVideo.release()
      this.introVideo = null
    }
    this.introPromise = null
  }
  preloadIntro() {
    if (!LOCAL_MEDIA || this.introPromise) return this.introPromise
    this.introPromise = loadChunkedVideo('packs/intro.json', (p) => {
      const el = $('#filmProgress')
      if (el && !el.hidden) el.textContent = `Đang mở phim… ${Math.round(p * 100)}%`
    })
      .then((res) => {
        if (this.disposed) {
          res.release()
          return null
        }
        this.introVideo = res
        return res
      })
      .catch((err) => {
        this.introPromise = null
        throw err
      })
    return this.introPromise
  }
  paintSprites(root) {
    const bgNodes = [...root.querySelectorAll('[data-bg]')]
    if (bgNodes.length) {
      loadPack('packs/scenes.pak.gz')
        .then((pack) => {
          for (const node of bgNodes) {
            if (!node.isConnected) continue
            const url = pack.getBlobUrl(node.dataset.bg)
            if (!url) continue
            if (node.tagName === 'IMG') node.src = url
            else node.style.backgroundImage = `url("${url}")`
          }
        })
        .catch(() => {})
    }
    for (const image of root.querySelectorAll('img')) {
      if (image.classList.contains('still')) continue
      let name = image.dataset.sprite || ''
      if (!name) {
        const src = image.getAttribute('src') || ''
        if (!src.startsWith('images/') || !src.endsWith('.png')) continue
        name = src.slice(7, -4)
      }
      if (/^(PyCave[01]|Grass|Space)$/.test(name)) continue
      if (name === 'Barrier') {
        image.src = getSpriteDataUrl('Barrier_icon')
        continue
      }
      if (hasSprite(name)) {
        image.src = getSpriteDataUrl(name)
        continue
      }
      if (/^(Pycachu|Diona|Sun)_/.test(name)) {
        image.src = getBossDataUrl(name)
        continue
      }
      const level = levels.findIndex((l) => name.startsWith(l.mob + '_'))
      if (level < 0 && !name.startsWith('Miku_')) continue
      const sprite = document.createElement('canvas')
      sprite.width = sprite.height = level < 0 ? 104 : 84
      const c = sprite.getContext('2d')
      c.translate(sprite.width / 2, sprite.height / 2)
      c.imageSmoothingEnabled = false
      const dir = name.includes('Left') ? -1 : 1
      if (level < 0)
        drawMiku(
          c,
          {
            dir,
            angle: dir > 0 ? 0 : Math.PI,
            move: name.includes('Run'),
            shotPose: name.includes('Shot') ? 0.1 : 0,
            dash: 0,
          },
          0.25,
        )
      else drawMob(c, level, dir, 0.3, image.hasAttribute('data-elite'), 'down')
      image.src = sprite.toDataURL()
    }
  }
  theme(level) {
    document.documentElement.dataset.theme = ['dream', 'forest', 'space'][Math.min(level, 2)]
    paintTitle()
  }
  updateMenu() {
    const { data, waiting, available } = this.progress
    this.theme(data.level)
    $('#playText').textContent = waiting
      ? 'Đang tải…'
      : data.level
        ? 'Chơi tiếp · ' + levels[data.level].name
        : 'Chơi'
    $('[data-do=new]').disabled = waiting
    $('[data-do=fresh]').disabled = waiting
    $('#saveWarning').hidden = available
  }
  fresh() {
    if (this.progress.data.level === 0) {
      this.begin(0)
      return
    }
    const stage = levels[this.progress.data.level].name
    this.show(
      'confirm',
      '<h2>Chơi mới?</h2><p>Bạn sẽ mất mốc đã lưu ở ' +
        stage +
        ' và bắt đầu lại từ PyCave.</p><div class="row">' +
        btn('home', 'Hủy', 'back', true) +
        btn('reset', 'Bắt đầu lại', 'play') +
        '</div>',
    )
  }
  resetRunStats() {
    this.runStats = {
      score: 0,
      kills: 0,
      eliteKills: 0,
      hearts: 0,
      notes: 0,
      damageTaken: 0,
      time: 0,
    }
  }
  recordStageStats(w) {
    if (!this.runStats) this.resetRunStats()
    this.runStats.score += w.score || 0
    this.runStats.kills += w.kills || 0
    this.runStats.eliteKills += w.eliteKills || 0
    this.runStats.hearts += w.heartsCollected || 0
    this.runStats.notes += w.notesCollected || 0
    this.runStats.damageTaken += w.damageTaken || 0
    this.runStats.time += w.time || 0
  }
  computeRank(s) {
    if (s.score >= 9500 && s.damageTaken <= 140) return { code: 'S', label: 'Huyền thoại ghế 39' }
    if (s.score >= 6500) return { code: 'A', label: 'Ngôi sao đêm diễn' }
    if (s.score >= 4000) return { code: 'B', label: 'Người giữ giai điệu' }
    return { code: 'C', label: 'Khán giả tận tâm' }
  }
  endingSummary() {
    const s = this.runStats || {
      score: 0,
      kills: 0,
      eliteKills: 0,
      hearts: 0,
      notes: 0,
      damageTaken: 0,
      time: 0,
    }
    const rank = this.computeRank(s)
    const mm = Math.floor(s.time / 60)
    const ss = String(Math.floor(s.time % 60)).padStart(2, '0')
    this.show(
      'end',
      `<h2>Hết</h2>
      <p>Ba giấc mơ đã bình yên — cảm ơn bạn và ${petName(this.pet)} đã đồng hành cùng Miku.</p>
      <div class="summary-board">
        <div class="rank-row">
          <span class="rank-badge" data-rank="${rank.code}">${rank.code}</span>
          <div><strong>${s.score.toLocaleString('vi-VN')} điểm</strong><small>${rank.label}</small></div>
        </div>
        <dl class="stat-grid">
          <div><dt>Ác linh đã hạ</dt><dd>${s.kills} <small>(${s.eliteKills} dị biến)</small></dd></div>
          <div><dt>Trái tim giải cứu</dt><dd>${s.hearts}</dd></div>
          <div><dt>Thời gian</dt><dd>${mm}:${ss}</dd></div>
          <div><dt>Sát thương nhận</dt><dd>${s.damageTaken}</dd></div>
          <div><dt>Nốt nhạc thu thập</dt><dd>${s.notes}</dd></div>
          <div><dt>Bạn đồng hành</dt><dd>${petName(this.pet)}</dd></div>
        </dl>
      </div>
      <div class="row">${btn('credits', 'Xem lại ghi công', 'book')}${btn('home', 'Về trang đầu', 'back', true)}</div>`,
    )
  }
  stopCredits() {
    if (!this.roll) return
    this.roll.onfinish = null
    this.roll.cancel()
    this.roll = null
  }
  syncRoll() {
    if (!this.roll) return
    if (this.rollPaused || this.hostPaused || document.hidden) this.roll.pause()
    else this.roll.play()
  }
  credits() {
    const reduced = this.view.motion.matches
    this.show(
      'credits',
      credits(this.pet) +
        '<div class="row">' +
        (reduced ? '' : btn('holdCredits', 'Tạm dừng', 'pause')) +
        btn('ending', 'Tổng kết', 'play', true) +
        '</div>',
    )
    this.rollPaused = false
    this.roll = startRoll(reduced, () => {
      if (!this.disposed && this.state === 'credits') this.endingSummary()
    })
    this.syncRoll()
  }
  begin(level) {
    if (this.progress.waiting || level > this.progress.data.level) return
    if (level === 0) this.resetRunStats()
    this.level = level
    this.pet = this.progress.data.pet
    if (level > 0) {
      this.sound.track('MagicalCure')
      this.brief()
    } else {
      this.sound.play('win')
      this.story(liveChapter)
    }
  }
  opening() {
    video.onvolumechange = null
    video.pause()
    video.removeAttribute('src')
    video.load()
    $('#filmProgress').hidden = true
    this.releaseIntroVideo()
    this.sound.track('MagicalCure')
    this.story(0)
  }
  cover() {
    if (this.state !== 'home' || this.disposed || this.hostPaused || document.hidden) return
    const ctx = $('.hero').getContext('2d')
    const draw = (now) => {
      if (this.state !== 'home' || this.disposed || this.hostPaused || document.hidden) return
      ctx.clearRect(0, 0, 96, 96)
      ctx.save()
      ctx.translate(48, 54)
      ctx.imageSmoothingEnabled = false
      drawMiku(
        ctx,
        { dir: 1, angle: Math.PI / 2, move: false, fullArt: true },
        this.view.motion.matches ? 0 : now / 1000,
      )
      ctx.restore()
      if (!this.view.motion.matches) this.coverFrame = requestAnimationFrame(draw)
    }
    cancelAnimationFrame(this.coverFrame)
    draw(performance.now())
  }
  home() {
    if (document.fullscreenElement && matchMedia('(pointer:coarse)').matches)
      try {
        screen.orientation?.unlock?.()
      } catch {
        /* No device lock in embedded browsers. */
      }
    video.pause()
    video.onvolumechange = null
    video.removeAttribute('src')
    video.load()
    $('#filmProgress').hidden = true
    this.releaseIntroVideo()
    this.world = null
    this.show('home')
    this.cover()
    this.sound.pause(true)
    this.sound.track(null)
    this.sound.pause(false)
  }
  async playIntro() {
    this.show('intro')
    const epoch = this.epoch
    const hear = $('[data-do=hear]')
    const progress = $('#filmProgress')
    $('#concert').textContent = globalThis.CURE_DIALOGUE?.concert ?? ''
    $('#concert').hidden = false
    hear.hidden = true
    progress.textContent = 'Đang mở phim…'
    progress.hidden = false
    try {
      const res = this.introVideo || (await this.preloadIntro())
      if (epoch !== this.epoch || this.state !== 'intro' || !res) return
      progress.hidden = true
      video.src = res.url
      video.muted = this.sound.muted
      hear.hidden = !video.muted
      hear.textContent = 'Bật tiếng'
      video.onvolumechange = () => {
        hear.hidden = !video.muted
      }
      video.play().catch(() => {
        if (this.state === 'intro') {
          hear.hidden = false
          hear.textContent = 'Phát phim'
        }
      })
    } catch {
      if (epoch !== this.epoch || this.state !== 'intro') return
      progress.hidden = true
      this.opening()
      this.notify('Không mở được phim. Bạn vẫn có thể chơi.')
    }
  }
  story(chapter, frame = 0) {
    this.chapter = chapter
    this.frameIndex = frame
    if (chapter === liveChapter && LOCAL_MEDIA) {
      this.preloadIntro().catch(() => {})
    }
    const last = frame === chapters[chapter].length - 1
    const previous = frame > 0 ? btn('previous', 'Lùi', 'back') : ''
    this.show(
      'story',
      `<div class="story-step">${chapter === liveChapter ? 'Liveshow · ' : ''}${String(frame + 1).padStart(2, '0')} / ${String(chapters[chapter].length).padStart(2, '0')}</div>` +
        storyScene(chapter, frame, this.pet) +
        '<div class="row">' +
        previous +
        btn('skipStory', 'Bỏ qua') +
        btn(
          'read',
          last
            ? [
                'Chọn pet',
                'Chuẩn bị',
                'Chuẩn bị',
                'Chuẩn bị',
                'Ghi công',
                LOCAL_MEDIA ? 'Xem biểu diễn' : 'Hạ màn',
              ][chapter]
            : 'Tiếp',
          'play',
          true,
        ) +
        '</div>',
    )
  }
  storyEnd() {
    if (this.chapter === liveChapter) {
      if (LOCAL_MEDIA) this.playIntro()
      else this.opening()
    } else if (this.chapter === 0) this.select()
    else if (this.chapter < 4) this.brief()
    else {
      this.sound.play('win')
      this.credits()
    }
  }
  select() {
    const options = Object.keys(pets)
      .map(
        (p) =>
          '<button data-do="' +
          p +
          '" aria-pressed="' +
          (p === this.pet) +
          '"><img alt="" src="images/' +
          p +
          '_Follow.png">' +
          petName(p) +
          '</button>',
      )
      .join('')
    this.show(
      'pet',
      '<h2>Chọn bạn đồng hành</h2><p>Ba giấc mơ đang bị ác linh chiếm giữ. Cùng Miku giải cứu những trái tim của người hâm mộ!</p><div class="pets">' +
        options +
        '</div><strong id="perk" aria-live="polite">' +
        pets[this.pet].effect +
        '</strong><div class="row">' +
        back +
        btn('brief', 'Tiếp tục', 'play', true) +
        '</div>',
    )
  }
  brief() {
    const rule = levels[this.level]
    this.show(
      'brief',
      `<h2>Dream ${this.level + 1} · ${rule.name}</h2>
      <div class="duel"><img alt="Miku" src="images/Miku_Shot_Right.png"><img alt="" src="images/Bullet.png"><img alt="${rule.boss}" src="images/${rule.boss}_Left.png"></div>
      <strong>${rule.boss} xuất hiện ở tâm bản đồ khi bản nhạc đầu tiên kết thúc.</strong><p>${rule.tip}</p>
      <div class="key-guide">
        <div class="key-group">
          <span class="key-cluster"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>
          <span>Di chuyển &amp; ngắm · Miku tự bơm thuốc (cần ảo trên điện thoại)</span>
        </div>
        <div class="key-actions">
          <span class="key-chip"><kbd>J</kbd><span>Khiên</span></span>
          <span class="key-chip"><kbd>K</kbd><span>Beam</span></span>
          <span class="key-chip"><kbd>Space</kbd><span>Dash</span></span>
        </div>
      </div>
      <div class="row">${btn('pet', 'Đổi pet', 'back')}${book}${btn('start', 'Vào trận', 'play', true)}</div>`,
    )
  }
  guide() {
    this.show(
      'guide',
      manual(this.page) +
        '<div class="row">' +
        btn('prev', 'Trước', 'back') +
        btn('close', 'Đóng', 'x') +
        btn('nextPage', 'Sau', 'play', true) +
        '</div>',
      this.returnTo === 'pause',
    )
  }
  async landscape() {
    if (!matchMedia('(pointer:coarse)').matches || window !== parent) return
    try {
      if (!document.fullscreenElement && document.fullscreenEnabled && screen.orientation?.lock)
        await document.documentElement.requestFullscreen()
      if (this.state === 'loading' || this.active) await screen.orientation?.lock?.('landscape')
    } catch {
      /* CSS keeps the arena horizontal if the browser denies the lock. */
    }
  }
  async start() {
    this.landscape()
    this.show('loading', '<h2>Đang mở giấc mơ…</h2>' + back)
    const epoch = this.epoch
    try {
      await this.view.load(this.level)
      if (epoch !== this.epoch) return
      this.world = new World(this.level, this.pet, (kind) =>
        kind === 'boss' ? this.sound.track(this.world.rule.bossMusic) : this.sound.play(kind),
      )
      this.sound.track(this.world.rule.music, true)
      this.world.musicRemaining = (dt) => this.sound.remaining(dt)
      this.run()
    } catch (error) {
      if (epoch !== this.epoch) return
      console.error(error)
      this.show(
        'error',
        '<p>Không tải được đấu trường.</p><div class="row">' +
          back +
          btn('start', 'Thử lại', 'play', true) +
          '</div>',
      )
    }
  }
  run() {
    this.show('battle')
    if (this.hostPaused) return
    if (document.hidden) {
      this.pause()
      return
    }
    this.sound.pause(false)
    this.last = performance.now()
    this.elapsed = 0
    canvas.focus({ preventScroll: true })
    this.raf = requestAnimationFrame(this.frame)
  }
  pause() {
    this.sound.pause(true)
    this.show(
      'pause',
      '<h2>Tạm dừng</h2><p>' +
        this.world.rule.name +
        ' · ' +
        petName(this.pet) +
        '</p><div class="key-guide compact"><div class="key-actions"><span class="key-chip"><kbd>J</kbd><span>Khiên</span><small>35 LP</small></span><span class="key-chip"><kbd>K</kbd><span>Beam</span><small>80 LP</small></span><span class="key-chip"><kbd>Space</kbd><span>Dash</span><small>1 nốt</small></span></div></div><div class="row">' +
        back +
        book +
        btn('resume', 'Tiếp tục', 'play', true) +
        '</div>',
      true,
    )
  }
  finish() {
    const w = this.world
    this.sound.play('beamStop')
    this.sound.track(null)
    if (w.result === 'lost') {
      this.show(
        'lost',
        '<h2>Giấc mơ dang dở</h2><p>' +
          w.rule.tip +
          '</p><div class="row">' +
          back +
          btn(this.level === 0 ? 'new' : 'start', 'Thử lại', 'play', true) +
          '</div>',
        true,
      )
    } else {
      this.sound.play('buff')
      this.sound.track('MagicalCure')
      this.recordStageStats(w)
      const next = this.level + 1
      this.progress.unlock(next, this.pet)
      this.level = Math.min(next, levels.length - 1)
      this.story(next + 1)
    }
  }
  action(id, button) {
    if (Object.hasOwn(pets, id)) {
      this.pet = id
      for (const b of document.querySelectorAll('.pets button'))
        b.setAttribute('aria-pressed', String(b.dataset.do === id))
      $('#perk').textContent = pets[id].effect
      return
    }
    switch (id) {
      case 'home':
        this.home()
        break
      case 'credits':
        this.credits()
        break
      case 'holdCredits':
        this.rollPaused = !this.rollPaused
        this.syncRoll()
        $('[data-do=holdCredits]').textContent = this.rollPaused ? 'Tiếp tục' : 'Tạm dừng'
        break
      case 'ending':
        this.endingSummary()
        break
      case 'new':
        this.begin(this.progress.data.level)
        break
      case 'fresh':
        this.fresh()
        break
      case 'reset':
        this.progress.clear()
        this.begin(0)
        break
      case 'pet':
        this.select()
        break
      case 'brief':
        if (!this.level) this.story(1)
        else this.brief()
        break
      case 'start':
        this.start()
        break
      case 'read':
        if (this.frameIndex + 1 === chapters[this.chapter].length) this.storyEnd()
        else this.story(this.chapter, this.frameIndex + 1)
        break
      case 'previous':
        if (this.frameIndex > 0) this.story(this.chapter, this.frameIndex - 1)
        break
      case 'skipStory':
        this.storyEnd()
        break
      case 'pause':
        this.pause()
        break
      case 'resume':
        this.run()
        break
      case 'guide':
        this.returnTo = this.state
        this.page = 1
        this.guide()
        break
      case 'topic':
        this.page = Number(button.dataset.page) || this.page
        this.guide()
        break
      case 'prev':
        this.page = this.page === 1 ? pageCount : this.page - 1
        this.guide()
        break
      case 'nextPage':
        this.page = (this.page % pageCount) + 1
        this.guide()
        break
      case 'close':
        if (this.returnTo === 'pause') this.pause()
        else if (this.returnTo === 'brief') this.brief()
        else this.home()
        $(this.returnTo === 'home' ? '#home [data-do=guide]' : '#panel [data-do=guide]')?.focus()
        break
      case 'skip':
        this.opening()
        break
      case 'hear':
        video.muted = false
        video.play().catch(() => this.notify('Hãy bấm phát trên trình xem phim.'))
        $('[data-do=hear]').hidden = true
        break
      case 'screen':
        ;(document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        ).catch(() => this.notify('Trình duyệt không hỗ trợ toàn màn hình.'))
        break
      case 'audio': {
        const b = $('[data-do=audio]'),
          mute = this.sound.toggle()
        b.title = b.ariaLabel = mute ? 'Bật âm thanh' : 'Tắt âm thanh'
        b.querySelector('use').setAttribute('href', mute ? '#mute' : '#sound')
        if (!mute) this.sound.play('buff')
        break
      }
    }
  }
}

loadPack('packs/sprites.pak.gz')
  .then((pack) => Promise.all([prepareMiku(pack), prepareBossArt(pack), prepareSprites(pack)]))
  .then(() => {
    if (!$('main')) return
    new Game()
    $('main').hidden = false
  })
  .catch((error) => {
    console.error(error)
    if ($('main')) document.body.textContent = 'Không tải được tài nguyên game. Hãy tải lại trang.'
  })
