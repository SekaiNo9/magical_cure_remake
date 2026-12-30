import { loadGzipBlob } from './asset-pack.js'

export class Sound {
  constructor(video) {
    this.video = video
    this.music = new Audio()
    this.music.loop = true
    this.music.volume = 0.29
    this.muted = false
    this.paused = false
    this.voices = new Map()
    this.trackSeq = 0
  }
  unlock() {
    if (!window.AudioContext) return
    this.ctx ??= new AudioContext()
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
  }
  track(name, once = false) {
    if (!LOCAL_MEDIA) return
    const seq = ++this.trackSeq
    if (!name) {
      this.music.pause()
      this.music.removeAttribute('src')
      this.music.dataset.track = ''
      this.name = null
      this.failed = false
      this.stalled = 0
      this.position = 0
      return
    }
    const changed = this.name !== name || once
    this.name = name
    if (changed) {
      this.music.pause()
      this.music.dataset.track = ''
      this.music.loop = !once
      this.failed = false
      this.stalled = 0
      this.position = 0
      loadGzipBlob('packs/audio/' + name + '.mp3.gz', 'audio/mpeg')
        .then((url) => {
          if (this.trackSeq !== seq || this.name !== name) return
          if (this.music.src !== url) this.music.src = url
          this.music.dataset.track = name
          this.music.loop = !once
          this.music.currentTime = 0
          this.resumeMusic()
        })
        .catch(() => {
          if (this.trackSeq === seq) this.failed = true
        })
      return
    }
    this.resumeMusic()
  }
  resumeMusic() {
    const src = this.music.src
    if (!this.name || !src || this.paused || this.music.ended || this.failed) return
    this.music.play().catch((err) => {
      if (this.music.src === src && err.name !== 'AbortError') this.failed = true
    })
  }
  remaining(dt) {
    const m = this.music
    if (!LOCAL_MEDIA || this.failed || m.error) return null
    if (!m.src) return Infinity
    if (m.ended) return 0
    this.stalled = m.currentTime === this.position ? this.stalled + dt : 0
    this.position = m.currentTime
    if (this.stalled > 10) {
      this.failed = true
      m.pause()
      return null
    }
    if (!Number.isFinite(m.duration)) return Infinity
    return Math.max(0.001, m.duration - m.currentTime)
  }
  pause(value) {
    this.paused = value
    if (value) {
      this.music.pause()
      for (const voice of this.voices.values()) voice.pause()
      if (!this.video.paused) this.resumeVideo = true
      this.video.pause()
    } else {
      if (this.resumeVideo && this.video.hasAttribute('src')) this.video.play().catch(() => {})
      this.resumeVideo = false
      this.resumeMusic()
    }
  }
  toggle() {
    this.muted = !this.muted
    this.video.muted = this.muted
    this.music.muted = this.muted
    if (this.muted) for (const voice of this.voices.values()) voice.pause()
    return this.muted
  }
  play(kind) {
    if (kind === 'beamStop') {
      this.voices.get('MikuBeam_sov')?.pause()
      return
    }
    if (this.muted || this.paused) return
    const sample = { beam: 'MikuBeam_sov', win: 'crowdpeople' }[kind]
    if (LOCAL_MEDIA && sample) {
      const existing = this.voices.get(sample)
      if (existing) {
        existing.currentTime = 0
        existing.play().catch(() => {})
        return
      }
      loadGzipBlob('packs/audio/' + sample + '.mp3.gz', 'audio/mpeg')
        .then((url) => {
          if (this.muted || this.paused) return
          const voice = new Audio(url)
          voice.volume = 0.4
          this.voices.set(sample, voice)
          voice.play().catch(() => {})
        })
        .catch(() => {})
      return
    }
    const c = this.ctx
    if (!c) return
    const [a, b, d, v] = {
      shot: [325, 655, 0.11, 0.021],
      hit: [182, 100, 0.05, 0.034],
      damage: [210, 35, 0.25, 0.09],
      burst: [140, 38, 0.18, 0.06],
      fireburst: [165, 32, 0.34, 0.085],
      block: [1000, 360, 0.13, 0.06],
      planet: [202, 48, 0.25, 0.045],
      dash: [450, 91, 0.16, 0.04],
      wave: [260, 880, 0.49, 0.045],
      beam: [900, 90, 0.48, 0.06],
      heal: [580, 1300, 0.18, 0.05],
      buff: [620, 1090, 0.13, 0.04],
      bossWake: [180, 540, 0.65, 0.09],
      bossDie: [420, 62, 0.9, 0.09],
      mikuDie: [480, 110, 0.85, 0.075],
    }[kind] || [550, 790, 0.09, 0.04]
    const node = c.createOscillator(),
      gain = c.createGain(),
      t = c.currentTime
    node.type = 'triangle'
    node.frequency.setValueAtTime(a, t)
    node.frequency.exponentialRampToValueAtTime(b, t + d)
    gain.gain.setValueAtTime(v, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + d)
    node.connect(gain).connect(c.destination)
    node.start(t)
    node.stop(t + d)
  }
}
