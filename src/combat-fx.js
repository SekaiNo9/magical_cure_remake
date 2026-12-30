const tau = 2 * Math.PI
const pop = (t) => 1 - (1 - t) ** 3
const grid = (n) => 2 * Math.round(n / 2)

// Small transparent stamps shared by all impacts. No fonts or network assets.
function stamp(rows, base, shine, shadow) {
  let image
  return (c, x, y, scale = 2) => {
    if (!image) {
      image = document.createElement('canvas')
      image.width = rows[0].length
      image.height = rows.length
      const ink = image.getContext('2d')
      const palette = { '#': '#211c46', b: base, w: shine, s: shadow }
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === '.') continue
          ink.fillStyle = palette[row[i]]
          ink.fillRect(i, j, 1, 1)
        }
      })
    }
    const w = image.width * scale
    const h = image.height * scale
    c.drawImage(image, Math.round(x - w / 2), Math.round(y - h / 2), w, h)
  }
}

const note = stamp(
  [
    '....####.',
    '..##wwwb#',
    '..#bbsss#',
    '..#b####.',
    '..#b#....',
    '.##b#....',
    '#wbb#....',
    '#bbs#....',
    '.###.....',
  ],
  '#ff95db',
  '#fff2fb',
  '#bb6cf5',
)
const heart = stamp(
  ['.##.##.', '#wb#bb#', '#wbbbb#', '#bbbbs#', '.#bbs#.', '..#s#..', '...#...'],
  '#ff72a7',
  '#ffe0e6',
  '#e43e80',
)
const cross = stamp(
  ['..###..', '..#w#..', '##wbw##', '#wbbbs#', '##sbs##', '..#s#..', '..###..'],
  '#90ff84',
  '#edffc8',
  '#45d59b',
)
const snow = stamp(
  [
    '....b....',
    '.b.bwb.b.',
    '..b.w.b..',
    '.b.bwb.b.',
    'bwwwswwwb',
    '.b.bwb.b.',
    '..b.w.b..',
    '.b.bwb.b.',
    '....b....',
  ],
  '#63c9ff',
  '#d7ffff',
  '#3e79df',
)
const shard = stamp(
  ['...#.', '..#w#', '..#b#', '.#wb#', '.#bs#', '#bs#.', '#s#..', '.#...'],
  '#74eafa',
  '#defaff',
  '#3491e3',
)

function spark(c, x, y, size, color) {
  x = grid(x)
  y = grid(y)
  c.fillStyle = color
  c.fillRect(x - size, y - 1, size * 2, 2)
  c.fillRect(x - 1, y - size, 2, size * 2)
  c.fillStyle = '#fff1b7'
  c.fillRect(x - 2, y - 2, 4, 4)
}

function ring(c, r, color, width, segments = 1, angle = 0) {
  c.beginPath()
  if (segments === 1) c.arc(0, 0, r, 0, tau)
  else
    for (let i = 0; i < segments; i++) {
      const start = angle + (tau * i) / segments
      c.moveTo(r * Math.cos(start), r * Math.sin(start))
      c.arc(0, 0, r, start, start + (tau * 0.72) / segments)
    }
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

// Narrow radial slivers leave the middle of the sprite visible, even when
// multiple beam hits overlap. Sample only the length of each sliver.
function rays(c, count, angle, r, length, color, tip) {
  c.fillStyle = color
  for (let i = 0; i < count; i++) {
    const a = angle + (tau * i) / count
    const dx = Math.cos(a),
      dy = Math.sin(a)
    const d = r * (i % 2 ? 0.85 : 1)
    const span = Math.ceil(length * (i % 2 ? 0.55 : 1))
    for (let k = 0; k < span; k += 3) {
      c.fillRect(grid((d + k) * dx) - 2, grid((d + k) * dy) - 2, 4, 4)
    }
    c.fillStyle = tip
    c.fillRect(grid((d + span) * dx) - 2, grid((d + span) * dy) - 2, 4, 4)
    c.fillStyle = color
  }
}

function impact(c, fx, t) {
  const burst = fx.kind === 'burst'
  const hot = burst ? '#ff9146' : '#ffd053'
  const tip = '#fff1af'
  const seed = ((fx.x || 0) * 0.11 + (fx.y || 0) * 0.17) % tau
  const start = burst ? 18 : 11
  const reach = burst ? fx.r : fx.r + 6
  const d = start + (reach - start) * pop(t)
  const n = burst ? 10 : 6
  if (t < 0.56) rays(c, n, seed, d, (1 - t / 0.56) * (burst ? 22 : 14), hot, tip)
  if (burst) {
    ring(c, d, '#4f173c8c', 5, 6, seed + t * 0.7)
    ring(c, d, hot, 3, 6, seed + t * 0.7)
  }
  if (t > 0.19) {
    for (let i = 0; i < n; i++) {
      const a = seed + ((i + 0.25) * tau) / n
      const r = d + (i % 3) * 4
      const x = grid(r * Math.cos(a))
      const y = grid(r * Math.sin(a) + t * t * 15)
      if (i % 3 === 0 && t < 0.7) spark(c, x, y, 6, tip)
      else {
        c.fillStyle = i % 2 ? hot : tip
        const size = t < 0.55 ? 4 : 2
        c.fillRect(x, y, size, size)
      }
    }
  }
}

// Two angular, split flares read differently from the circular shield.
function damage(c, r, t) {
  const offset = 40 + r * 0.6 * Math.abs(1 - pop(t * 1.15)) + Math.max(0, t - 0.45) * 16
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      const x = grid(side * (offset + Math.abs(i) * 2))
      const y = i * 4
      c.fillStyle = '#872451'
      c.fillRect(x - 4, y - 3, 8, 6)
      c.fillStyle = '#ff526c'
      c.fillRect(x - 3, y - 2, 6, 4)
      c.fillStyle = '#ffc2b3'
      c.fillRect(x - side * 2, y - 2, 2, 4)
    }
    for (let i = 0; i < 4; i++) {
      const x = grid(side * (offset + 12 + t * (i + 2) * 6))
      const y = grid((i - 1.5) * (14 + 16 * t))
      c.fillStyle = i % 2 ? '#ff8190' : '#ffbd8e'
      c.fillRect(x, y, t < 0.55 ? 6 : 3, 3)
    }
  }
}

function shield(c, fx, t) {
  const breaking = fx.kind === 'wave'
  const ice = fx.duration > 1
  const forming = !breaking && (ice || fx.r === 68)
  const r = forming ? 42 + (fx.r - 42) * (1 - pop(t)) : 36 + (fx.r - 36) * pop(t)
  const count = breaking ? 10 : 6
  const turn = (forming ? -1 : 1) * t * 0.86
  ring(c, r, '#12468dd4', 6, count, turn)
  ring(c, r, '#84faff', 3, count, turn)
  if (breaking) {
    ring(c, 35 + (fx.r - 35) * t, '#8db9ffab', 2, 8, -turn)
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + turn * 0.3
      const d = r * (i % 2 ? 0.78 : 0.97)
      c.save()
      c.translate(grid(Math.cos(a) * d), grid(Math.sin(a) * d + 22 * t * t))
      c.rotate((Math.floor((a + t * 3) / (Math.PI / 2)) * Math.PI) / 2)
      shard(c, 0, 0, i % 2 ? 1 : 2)
      c.restore()
    }
    return
  }
  if (!forming) {
    rays(c, 8, turn, r, 15 * (1 - t), '#55cfff', '#c7ffff')
    return
  }
  ring(c, r + 6, '#b8e7ff96', 2, count, -turn)
  for (let i = 0; i < count; i++) {
    const a = turn + (tau * i) / count
    const x = Math.cos(a) * r,
      y = Math.sin(a) * r
    if (ice) snow(c, x, y)
    else spark(c, x, y, 6, '#73fcff')
  }
}

function soundWave(c, r, t) {
  const radius = 46 + (r - 46) * (1 - (1 - t) ** 2)
  // Concentric crests, short equalizer bars and notes travel together.
  ring(c, radius, '#1d3c768c', 7)
  ring(c, radius, '#78fdf5', 3)
  ring(c, radius - 6, '#cefcff92', 2)
  if (t > 0.12) {
    const echo = 40 + (radius - 40) * (t - 0.12) * 0.65
    ring(c, echo, '#ffa2edaa', 3, 16, -t)
    ring(c, (echo + radius) / 2, '#a29dffba', 2, 16, t)
  }
  const bars = radius < 125 ? 32 : 96
  for (let i = 0; i < bars; i++) {
    const a = (i * tau) / bars
    const h = 4 + 2 * Math.round(7 * Math.abs(Math.sin(i * 0.71 + t * 13)))
    const dx = Math.cos(a),
      dy = Math.sin(a)
    c.fillStyle = i % 4 ? '#64cfffbb' : '#ed91ec'
    for (let d = 10; d < h + 10; d += 4)
      c.fillRect(grid((radius - d) * dx), grid((radius - d) * dy), 3, 3)
  }
  const count = radius < 125 ? 4 : 12
  for (let i = 0; i < count; i++) {
    const angle = (i * tau) / count + t * 0.6
    note(c, Math.cos(angle) * radius, Math.sin(angle) * radius, radius > 180 ? 3 : 2)
    const a = angle + Math.PI / count
    spark(c, radius * Math.cos(a), radius * Math.sin(a), 6, '#ffb9fa')
  }
}

function pickup(c, fx, t) {
  const healing = fx.kind === 'heal'
  const pet = fx.duration > 1 && fx.r <= 60
  const icon = healing ? cross : pet || fx.source === 'Song' ? note : heart
  const color = healing ? '#82f59d' : icon === note ? '#cf9cff' : '#ff86be'
  const count = pet ? 3 : 2
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const life = t - i * 0.12
      if (life < 0) continue
      const x = side * (Math.max(41, fx.r * 0.7) + 8 * Math.sin(life * 5 + i) + i * 7)
      const y = 26 - life * 84 + i * 3
      if (i === 0 || (pet && i === 2)) icon(c, x, y, i === 0 ? 2 : 1)
      else spark(c, x, y, 6, color)
      c.fillStyle = color
      c.fillRect(grid(x) + 4, grid(y) + 12, 2, 4)
    }
  }
  if (pet) ring(c, 39 + pop(t) * 17, color, 2, 8, t * 1.4)
}

function fireburst(c, fx, t) {
  const reach = fx.r + 12
  const d = 14 + (reach - 14) * pop(t)
  // Expanding multi-tone fireball flash & fiery rings
  if (t < 0.35) {
    c.fillStyle = `rgba(255, 250, 200, ${(1 - t / 0.35) * 0.65})`
    c.beginPath()
    c.arc(0, 0, d * 0.85, 0, tau)
    c.fill()
  }
  ring(c, d, '#661a24', 8)
  ring(c, d, '#ff4d24', 5)
  ring(c, d * 0.82, '#ffad33', 3)
  rays(c, 12, t * 0.9, d * 0.65, (1 - t) * 26 + 6, '#ff6d24', '#fff5a3')
  // Flying pixel embers & fiery debris
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12 + (fx.x % 7) * 0.1
    const r = d + (i % 3) * 8 * t
    const ex = grid(r * Math.cos(a))
    const ey = grid(r * Math.sin(a) - 18 * t + 28 * t * t)
    c.fillStyle = i % 3 === 0 ? '#fff5a3' : i % 2 ? '#ff8f2e' : '#e6392e'
    c.fillRect(ex - 2, ey - 2, t < 0.6 ? 6 : 4, t < 0.6 ? 6 : 4)
  }
}

function scorch(c, fx, t) {
  const fade = t > 0.72 ? (1 - t) / 0.28 : 1
  c.save()
  c.globalAlpha *= fade
  // Cracked smoldering ground scorch mark
  const r = fx.r * 0.78
  c.fillStyle = '#180c1f'
  c.beginPath()
  c.ellipse(0, 0, r, r * 0.62, 0, 0, tau)
  c.fill()
  c.fillStyle = '#3b1526'
  c.beginPath()
  c.ellipse(0, 0, r * 0.76, r * 0.46, 0, 0, tau)
  c.fill()
  // Glowing ember veins inside crater
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + (fx.x % 5) * 0.4
    c.fillStyle = i % 2 ? '#ff6a2b' : '#ffc93c'
    const px = grid(Math.cos(a) * r * 0.46)
    const py = grid(Math.sin(a) * r * 0.28)
    c.fillRect(px - 2, py - 2, 4, 4)
  }
  // Flickering pixel flames & rising embers
  const phase = fx.left * 9
  for (let i = 0; i < 6; i++) {
    const ox = grid(Math.sin(i * 4.7 + fx.x) * r * 0.55)
    const oy = grid(Math.cos(i * 3.1 + fx.y) * r * 0.25)
    const h = 4 + Math.round(6 * Math.abs(Math.sin(phase + i * 1.4)))
    c.fillStyle = '#ff4d24'
    c.fillRect(ox - 2, oy - h, 4, h)
    c.fillStyle = '#ffd24c'
    c.fillRect(ox - 1, oy - Math.max(2, h - 3), 2, Math.max(2, h - 3))
    // Tiny rising ember spark
    const life = (phase * 0.16 + i * 0.37) % 1
    c.fillStyle = '#fff5a3'
    c.fillRect(ox + Math.round(Math.sin(phase + i) * 4), oy - 6 - Math.round(life * 28), 2, 2)
  }
  c.restore()
}

function burn(c, fx, t) {
  const phase = fx.left * 12
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7 + phase * 0.22
    const rx = 26 + Math.sin(phase + i) * 4
    const life = (phase * 0.25 + i * 0.19) % 1
    const ex = grid(Math.cos(a) * rx)
    const ey = grid(14 - life * 48)
    c.fillStyle = i % 2 ? '#ff6a2b' : '#ffe066'
    c.fillRect(ex - 2, ey - 2, 4, 4)
    c.fillStyle = '#fffbe6'
    c.fillRect(ex - 1, ey - 1, 2, 2)
  }
}

// Caller supplies the world transform, lifetime fade and floating numbers.
export function drawImpact(c, fx, reduced) {
  const age = Math.min(1, Math.max(0, 1 - fx.left / fx.duration))
  const t = reduced ? 0.42 : age
  c.save()
  c.imageSmoothingEnabled = false
  switch (fx.kind) {
    case 'hit':
    case 'burst':
      impact(c, fx, t)
      break
    case 'fireburst':
      fireburst(c, fx, t)
      break
    case 'scorch':
      scorch(c, fx, reduced ? 0.3 : age)
      break
    case 'burn':
      burn(c, fx, t)
      break
    case 'damage':
      damage(c, fx.r, t)
      break
    case 'block':
      shield(c, fx, t)
      break
    case 'wave':
      if (fx.r <= 140) shield(c, fx, t)
      else soundWave(c, fx.r, reduced ? 1 : t)
      break
    case 'heal':
    case 'buff':
      pickup(c, fx, t)
      break
  }
  c.restore()
}
