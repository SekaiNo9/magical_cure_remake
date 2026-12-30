export class Input {
  constructor(canvas, active) {
    this.keys = new Set()
    this.pad = document.querySelector('#pad')
    this.knob = this.pad.querySelector('i')
    this.reset()
    window.addEventListener('keydown', (e) => {
      if (!active() || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return
      if (
        ![
          'KeyA',
          'KeyS',
          'KeyD',
          'KeyW',
          'ArrowLeft',
          'ArrowUp',
          'ArrowRight',
          'ArrowDown',
          'KeyJ',
          'KeyK',
          'Space',
        ].includes(e.code)
      )
        return
      e.preventDefault()
      if (!e.repeat && ['KeyJ', 'KeyK', 'Space'].includes(e.code))
        this.skill = e.code === 'Space' ? 'Space' : e.code[3]
      this.keys.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    this.pad.onpointerdown = (e) => {
      if (!active() || e.pointerType !== 'touch' || e.button !== 0 || this.pointer !== null) return
      canvas.focus({ preventScroll: true })

      this.pointer = e.pointerId
      this.pad.setPointerCapture(e.pointerId)
      this.track(e)
    }
    this.pad.onpointermove = (e) => this.track(e)
    this.pad.onpointerup =
      this.pad.onlostpointercapture =
      this.pad.onpointercancel =
        (e) => {
          if (this.pointer === e.pointerId) this.release()
        }
    for (const btn of document.querySelectorAll('[data-skill]')) {
      btn.onpointerdown = (e) => {
        if (!active() || e.pointerType !== 'touch') return
        e.preventDefault()
        this.skill = btn.dataset.skill
      }
    }
  }
  release() {
    this.pointer = null
    this.dx = this.dy = 0
    this.knob.style.transform = ''
  }
  reset() {
    this.keys.clear()
    this.skill = null
    this.release()
  }
  track(e) {
    if (this.pointer !== e.pointerId) return
    const b = this.pad.getBoundingClientRect()
    const u = e.clientX - b.left - b.width / 2,
      v = e.clientY - b.top - b.height / 2
    const rotated = matchMedia('(pointer:coarse) and (orientation:portrait)').matches
    const x = rotated ? v : u,
      y = rotated ? -u : v
    const dist = Math.hypot(x, y),
      angle = (Math.round((Math.atan2(y, x) * 4) / Math.PI) * Math.PI) / 4
    const radius = Math.min(dist, b.width * 0.31)
    this.knob.style.transform =
      'translate(' + Math.cos(angle) * radius + 'px,' + Math.sin(angle) * radius + 'px)'
    this.dx = dist > b.width * 0.08 ? Math.round(Math.cos(angle)) : 0
    this.dy = dist > b.width * 0.08 ? Math.round(Math.sin(angle)) : 0
  }
  read() {
    const key = (a, b) => Number(this.keys.has(a) || this.keys.has(b))
    const input = {
      dx: this.pointer !== null ? this.dx : key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
      dy: this.pointer !== null ? this.dy : key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp'),
      skill: this.skill,
    }
    this.skill = null
    return input
  }
}
