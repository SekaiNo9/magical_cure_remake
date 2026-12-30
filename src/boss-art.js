// High-detail pixel-art boss renderer powered by sprites.pak.gz:
//   • Pycachu: Spectral hooded Pikachu + electric serpent (sleep, idle, cast, storm)
//   • Diona:   Towering carnivorous Rafflesia/flytrap plant boss (sleep, idle, heal, thorn)
//   • Sun:     Multi-layer radiant solar star & black eclipse (sleep, idle, flare, eclipse)
// Also keeps all deterministic telegraph/awakening/aura FX and fixes solar rush angle.

const tau = Math.PI * 2
const bossNames = ['Pycachu', 'Diona', 'Sun']

const BOSS_KEYS = [
  'Diona_sleep',
  'Diona_idle',
  'Diona_heal',
  'Diona_thorn',
  'Pycachu_sleep',
  'Pycachu_idle',
  'Pycachu_cast',
  'Pycachu_storm',
  'Sun_sleep',
  'Sun_idle',
  'Sun_flare',
  'Sun_eclipse',
]

const bossImages = {}
const bossCanvasCache = new Map()
const bossUrlCache = new Map()

export async function prepareBossArt(pack) {
  bossCanvasCache.clear()
  bossUrlCache.clear()
  await Promise.all(
    BOSS_KEYS.map(async (key) => {
      if (pack.has(key)) bossImages[key] = await pack.getImage(key)
    }),
  )
}

function resolveSpriteSpec(boss, pose) {
  const sleep = /^Sleep([0-3])$/.exec(pose)
  if (boss === 'Diona') {
    if (sleep) {
      const idx = Number(sleep[1])
      if (idx <= 1) return { key: 'Diona_sleep', scale: 1, flip: false }
      return { key: 'Diona_idle', scale: idx === 2 ? 0.88 : 0.96, flip: false }
    }
    if (pose === 'skill2' || pose === 'skill4') return { key: 'Diona_heal', scale: 1, flip: false }
    if (pose === 'skill1' || pose === 'skill3') return { key: 'Diona_thorn', scale: 1, flip: false }
    return { key: 'Diona_idle', scale: 1, flip: pose === 'Left' }
  }
  if (boss === 'Pycachu') {
    if (sleep) {
      const idx = Number(sleep[1])
      if (idx <= 2) return { key: 'Pycachu_sleep', scale: 1, flip: false }
      return { key: 'Pycachu_idle', scale: 0.96, flip: false }
    }
    if (pose === 'skill3') return { key: 'Pycachu_storm', scale: 1.03, flip: false }
    if (pose === 'skill1' || pose === 'skill2') return { key: 'Pycachu_cast', scale: 1, flip: false }
    return { key: 'Pycachu_idle', scale: 1, flip: pose === 'Left' }
  }
  // Sun
  if (sleep) {
    const idx = Number(sleep[1])
    if (idx <= 2) return { key: 'Sun_sleep', scale: 1, flip: false }
    return { key: 'Sun_idle', scale: 0.96, flip: false }
  }
  if (pose === 'skill2') return { key: 'Sun_eclipse', scale: 1.02, flip: false }
  if (pose === 'skill1' || pose === 'skill3') return { key: 'Sun_flare', scale: 1.04, flip: false }
  return { key: 'Sun_idle', scale: 1, flip: pose === 'Left' }
}

function buildBossCanvas(name) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 208
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  const [boss, pose = 'idle'] = name.split('_')
  const spec = resolveSpriteSpec(boss, pose)
  const img = bossImages[spec.key]
  if (img) {
    const size = Math.round(168 * spec.scale)
    c.save()
    c.translate(104, 104)
    if (spec.flip) c.scale(-1, 1)
    c.drawImage(img, -Math.round(size / 2), -Math.round(size / 2), size, size)
    c.restore()
  }
  return canvas
}

export function getBossCanvas(name) {
  if (!bossCanvasCache.has(name)) {
    bossCanvasCache.set(name, buildBossCanvas(name))
  }
  return bossCanvasCache.get(name)
}

export function getBossDataUrl(name) {
  if (!bossUrlCache.has(name)) {
    bossUrlCache.set(name, getBossCanvas(name).toDataURL())
  }
  return bossUrlCache.get(name)
}

// ---------------------------------------------------------------------------
// Deterministic Quantized Arena Boss Animations
// ---------------------------------------------------------------------------

function pixel(c, x, y, r, color) {
  c.fillStyle = color
  c.fillRect(2 * Math.round(x / 2) - r, 2 * Math.round(y / 2) - r, r * 2, r * 2)
}

function glint(c, x, y, r, color) {
  pixel(c, x, y, r, color)
  c.fillStyle = '#fffee0'
  c.fillRect(Math.round(x) - r * 2, Math.round(y) - 1, r * 4, 2)
  c.fillRect(Math.round(x) - 1, Math.round(y) - r * 2, 2, r * 4)
}

function trail(c, points, color, width) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(Math.round(x), Math.round(y))
  c.strokeStyle = color
  c.lineJoin = 'bevel'
  c.lineWidth = width
  c.stroke()
}

function bolt(c, angle, length, index) {
  c.save()
  c.rotate(angle)
  const bend = Math.round(4 * Math.cos(index * 13))
  const path = [
    [54, 0],
    [62 + length * 0.3, -9 + bend],
    [62 + length * 0.17, 7 + bend],
    [64 + length * 0.66, -5],
    [62 + length * 0.56, 7],
    [66 + length, 0],
  ]
  trail(c, path, '#dc7c29', 7)
  trail(c, path, '#ffe244', 5)
  trail(c, path, '#fffdd7', 2)
  c.restore()
}

function electric(c, enemy, t, phase, image) {
  const { skill } = enemy
  const clock = Math.floor(t * 9)
  const charge = Math.sin(Math.PI * phase)
  const jumping = skill === 1
  const count = skill === 3 ? 8 : jumping ? 3 : 6
  const reach = 22 + charge * (skill === 3 ? 30 : 16)
  const rise = Math.round(3 * Math.sin(t * 3) + (jumping ? 18 : 6) * charge)
  c.translate(0, -rise)
  if (!skill) {
    for (let i = 0; i < 3; i++) {
      const a = t * 1.7 + (i * tau) / 3
      bolt(c, a, 12 + 8 * Math.sin(clock + i), clock + i)
    }
    for (let i = 0; i < 8; i++) {
      const rising = (t * 0.65 + i * 0.37) % 1
      glint(
        c,
        Math.sin(i * 4 + t) * 76,
        74 - rising * 142,
        Math.round(1 + 2 * (1 - rising)),
        i % 2 ? '#93fafa' : '#ffc337',
      )
    }
  }
  if (skill) {
    for (let i = 0; i < count; i++) {
      const angle = jumping ? -Math.PI / 2 + i * 0.61 : (tau * i) / count + Math.sin(t * 3) * 0.22
      bolt(c, angle, reach + 8 * Math.sin(i + clock), i + clock)
    }
    if (jumping && t) {
      for (let j = 3; j > 0; j--) {
        c.save()
        c.globalAlpha *= (4 - j) * 0.065 * charge
        const drift = Math.round(9 * charge * j)
        c.drawImage(image, -104 + drift, -104 - drift)
        c.restore()
      }
    }
  }
  c.drawImage(image, -104, -104)
  if (!skill) return
  if (jumping) {
    for (let i = 0; i < 4; i++) {
      const f = (phase * 2 + i * 0.25) % 1
      const x = 73 + 30 * f
      const y = -x + Math.sin(i * 9) * 22
      trail(
        c,
        [
          [x, y],
          [x - 16, y + 16],
        ],
        '#ffffbd',
        3,
      )
    }
  } else if (skill === 2) {
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + t * 3
      const r = 74 + phase * 42
      glint(c, Math.cos(a) * r, Math.sin(a) * r, 3, '#ffd120')
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const f = (phase * 2 + i * 0.41) % 1
      const x = Math.cos(i * 5) * 86
      pixel(c, x, 80 - 160 * f, 3, '#98f7ff')
    }
  }
}

function vine(c, side, growth, t, thorny) {
  const path = []
  for (let i = 0; i <= Math.round(14 * growth); i++) {
    const x = side * (24 + i * 5 + 11 * Math.cos(i * 0.5 + t * 5))
    const y = 62 - i * 6 + 4 * Math.sin(i * 0.4 + t * 3)
    path.push([x, y])
  }
  trail(c, path, '#1a1530', 11)
  trail(c, path, '#257d54', 7)
  trail(c, path, '#57cc62', 3)
  for (let i = 2; i < path.length; i += 3) {
    const [x, y] = path[i]
    const direction = i % 2 ? -side : side
    trail(
      c,
      [
        [x, y],
        [x + direction * 8, y - 5],
        [x + direction * 4, y - 6],
      ],
      thorny ? '#ff7080' : '#bdff70',
      4,
    )
  }
}

function bloom(c, enemy, t, phase, image) {
  const { skill } = enemy
  if (skill) {
    const growth = Math.min(1, phase * 5, (1 - phase) * 5)
    for (const side of [-1, 1]) vine(c, side, growth, t, skill === 3)
  }
  const lean = skill === 1 ? Math.sin(phase * 4 * Math.PI) * 0.065 : Math.sin(t * 2) * 0.022
  c.save()
  c.translate(0, 62)
  c.rotate(lean)
  c.drawImage(image, -104, -166)
  c.restore()
  if (enemy.solarChannel > 0) {
    // Converging golden solar rays & 5s countdown ring while Diona absorbs sunlight!
    const p = 1 - enemy.solarChannel / 5.0
    c.save()
    c.strokeStyle = '#ffe566'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 92, -Math.PI / 2, -Math.PI / 2 + tau * (1 - p))
    c.stroke()
    for (let i = 0; i < 12; i++) {
      const f = (t * 1.2 + i / 12) % 1
      const a = (i * tau) / 12 + t * 0.6
      const r = 135 - f * 95
      pixel(c, Math.cos(a) * r, Math.sin(a) * r, 3, i % 2 ? '#fff8b0' : '#ffae3d')
    }
    c.restore()
  }
  if (skill === 1) {
    for (let i = 0; i < 6; i++) {
      const f = (phase * 2 + i * 0.37) % 1
      const side = i % 2 ? -1 : 1
      const x = side * (48 + 38 * f)
      const y = (i % 2 ? -34 : -8) - 108 * f
      pixel(c, x, y + 4, 4, '#257d54')
      pixel(c, x, y, 4, '#8bd747')
      pixel(c, x - 2, y - 2, 2, '#fffda0')
    }
  } else if (skill === 2) {
    for (let i = 0; i < 8; i++) {
      const f = (phase * 3 + i / 8) % 1
      const x = Math.sin(i * 8.2) * (96 - 54 * f)
      const y = 78 - 132 * f
      if (enemy.casting > 0.8) {
        pixel(c, x, y, 3, '#c2ff75')
      } else {
        c.fillStyle = '#c4ff7b'
        c.fillRect(Math.round(x) - 2, Math.round(y) - 6, 4, 12)
        c.fillRect(Math.round(x) - 6, Math.round(y) - 2, 12, 4)
      }
    }
  } else if (skill === 3) {
    for (let i = 0; i < 9; i++) {
      const a = t * 2 + (i * tau) / 9
      const radius = 84 + Math.sin(phase * Math.PI) * 20
      const x = radius * Math.cos(a)
      const y = radius * Math.sin(a)
      pixel(c, x, y, 4, '#a6264d')
      pixel(c, x + 2, y + 2, 2, '#ff96b2')
    }
  }
}

function solar(c, enemy, t, phase, image) {
  const { skill } = enemy
  const angle = enemy.rush?.angle ?? enemy.lookAngle ?? 0
  c.translate(0, Math.round(Math.sin(t * 4) * 4))
  if (enemy.solarChannel > 0) {
    // Converging golden solar rays & 5s countdown ring while Diona absorbs sunlight!
    const p = 1 - enemy.solarChannel / 5.0
    c.save()
    c.strokeStyle = '#ffe566'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 92, -Math.PI / 2, -Math.PI / 2 + tau * (1 - p))
    c.stroke()
    for (let i = 0; i < 12; i++) {
      const f = (t * 1.2 + i / 12) % 1
      const a = (i * tau) / 12 + t * 0.6
      const r = 135 - f * 95
      pixel(c, Math.cos(a) * r, Math.sin(a) * r, 3, i % 2 ? '#fff8b0' : '#ffae3d')
    }
    c.restore()
  }
  if (skill === 1) {
    c.save()
    c.rotate(angle)
    for (let i = 0; i < 16; i++) {
      const f = (i * 0.43 + phase * 4) % 1
      const y = Math.sin(i * 9) * 62 * (1 - f * 0.3)
      const x = -50 - f * 102
      c.fillStyle = i % 3 ? '#ff6a2b' : '#ffe262'
      c.fillRect(Math.round(x), Math.round(y), Math.round(52 * (1 - f)) + 5, 4)
    }
    c.restore()
  } else if (skill === 2) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 20; j++) {
        const f = (j / 20 + phase * 1.5) % 1
        const a = (i * tau) / 3 + f * 2 + t * 2
        const r = 142 - 96 * f
        pixel(
          c,
          r * Math.cos(a),
          r * Math.sin(a),
          2 + Math.round(f * 2),
          j % 4 ? '#9362d4' : '#ffe3ff',
        )
      }
    }
  } else if (skill === 3) {
    for (let i = 0; i < 20; i++) {
      const a = (i * tau) / 20 + phase * 0.8
      const r = 108 + Math.sin(t * 13 + i) * 11
      const x = Math.cos(a)
      const y = Math.sin(a)
      trail(
        c,
        [
          [72 * x, 72 * y],
          [r * x, r * y],
        ],
        '#ff4d24',
        9,
      )
      trail(
        c,
        [
          [74 * x, 74 * y],
          [(r - 5) * x, (r - 5) * y],
        ],
        '#ffdf46',
        4,
      )
    }
  }
  c.save()
  if (skill === 1) c.rotate(0.14 * Math.cos(t * 11))
  else if (skill === 3) c.rotate(0.08 * Math.sin(phase * 6 * Math.PI))
  c.drawImage(image, -104, -104)
  c.restore()
  if (t && skill !== 2) {
    for (let i = 0; i < 6; i++) {
      const a = t * 1.4 + (i * tau) / 6
      const r = 82 + Math.sin(t * 3 + i) * 8
      pixel(c, Math.cos(a) * r, Math.sin(a) * r, 2, i % 2 ? '#ffe066' : '#ff6b35')
    }
  }
  if (skill === 2) {
    for (let i = 0; i < 44; i++) {
      const a = (i * tau) / 44 + t * 3
      const x = 86 * Math.cos(a)
      const y = 18 * Math.sin(a) - x * 0.24
      if (Math.sin(a) > 0 || Math.abs(x) > 64)
        pixel(c, x, y, i % 4 ? 2 : 3, i % 5 ? '#e4c2ff' : '#9362d4')
    }
  }
}

const animate = [electric, bloom, solar]

export function drawBoss(c, enemy, level, t, frame) {
  const { dir, skill, awakening, castDuration, casting } = enemy
  const prefix = bossNames[level] + '_'
  if (awakening > 0) {
    const phase = Math.max(0, 1 - awakening / 1.5)
    const index = Math.min(3, Math.floor(phase * 4))
    const tremor = t && level !== 0 ? Math.round(Math.sin(t * 48) * (1 - phase) * 5) : 0
    if (t) {
      const ringR = 55 + phase * 115
      c.save()
      c.strokeStyle = ['#ffe04a', '#bdff70', '#ff7b34'][level]
      c.lineWidth = 4
      c.globalAlpha = 1 - phase * 0.7
      c.beginPath()
      c.arc(0, 0, ringR, 0, tau)
      c.stroke()
      c.restore()
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12 + t * 1.4
        const r = 128 - 44 * phase
        glint(c, Math.cos(a) * r, Math.sin(a) * r, 3, ['#ffe04a', '#bdff70', '#ff9034'][level])
      }
    }
    c.drawImage(frame(prefix + 'Sleep' + index), -104 + tremor, -104)
    return
  }
  const phase = skill && castDuration ? Math.min(1, Math.max(0, 1 - casting / castDuration)) : 0
  let pose = enemy.recovering > 0 ? 'skill2' : skill ? 'skill' + skill : dir < 0 ? 'Left' : 'Right'
  if (t && skill && level === 1 && skill !== 4) {
    if (phase < 0.1 || phase > 0.91) pose = 'Sleep3'
    else if (phase < 0.17 || phase > 0.84) pose = 'Sleep2'
  }
  const image = frame(prefix + pose)
  if (!t) {
    c.drawImage(image, -104, -104)
    return
  }
  if (enemy.recovering > 0 && level === 2) {
    c.save()
    const pulse = 0.7 + 0.3 * Math.sin(t * 16)
    c.globalAlpha = pulse
    c.strokeStyle = '#e0a0ff'
    c.lineWidth = 4
    c.beginPath()
    c.arc(0, 0, 74 + (1 - enemy.recovering / 2) * 32, 0, tau)
    c.stroke()
    c.drawImage(image, -104, -104)
    c.restore()
    return
  }
  animate[level](c, enemy, t, phase, image)
}
