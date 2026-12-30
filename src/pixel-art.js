// Upgraded high-detail cel-shaded 2D JRPG pixel-art palette, PixelGrid builder,
// mob/elite/pet/pickup registry matching the visual craft of Miku & the boss sheets.
// Yukine_Follow loads directly from sprites.pak.gz when prepared in the browser.

export const PALETTE = {
  '#': '#1a1530',
  w: '#fff9f5',
  l: '#e4e2f2',
  m: '#b7b3d4',
  s: '#7b78a0',
  k: '#3d3a5c',
  W: '#ffffff',
  I: '#e8f7ff',
  C: '#bde6ff',
  B: '#73c2f0',
  S: '#4794cc',
  t: '#a8f9ff',
  a: '#38d8e8',
  b: '#18a3c4',
  d: '#136b8e',
  f: '#ffedd8',
  c: '#e7bfa0',
  p: '#ff9ab5',
  r: '#ea4a6f',
  q: '#a6264d',
  u: '#c2ff75',
  v: '#57cc62',
  g: '#257d54',
  z: '#174c3c',
  y: '#fff599',
  o: '#ffcb3d',
  e: '#e88725',
  n: '#a1481e',
  i: '#dfbfff',
  j: '#9362d4',
  x: '#4c327d',
  V: '#2b1b4f',
  h: '#6e4030',
}

export class PixelGrid {
  constructor(w, h) {
    this.w = w
    this.h = h
    this.cells = new Array(w * h).fill(null)
  }
  get(x, y) {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return null
    return this.cells[iy * this.w + ix]
  }
  set(x, y, color) {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return
    this.cells[iy * this.w + ix] = color
  }
  rect(x, y, w, h, color) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x0 + i, y0 + j, color)
  }
  oval(cx, cy, rx, ry, colorFn) {
    const x0 = Math.floor(cx - rx - 1)
    const x1 = Math.ceil(cx + rx + 1)
    const y0 = Math.floor(cy - ry - 1)
    const y1 = Math.ceil(cy + ry + 1)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        const d = dx * dx + dy * dy
        if (d <= 1.0) {
          const c = typeof colorFn === 'function' ? colorFn(x, y, dx, dy, Math.sqrt(d)) : colorFn
          if (c) this.set(x, y, c)
        }
      }
    }
  }
  dot(cx, cy, r, colorFn) {
    this.oval(cx, cy, r, r, colorFn)
  }
  poly(points, color) {
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 1; i < points.length; i += 2) {
      if (points[i] < minY) minY = points[i]
      if (points[i] > maxY) maxY = points[i]
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const cuts = []
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
        const y1 = points[i + 1]
        const y2 = points[j + 1]
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          cuts.push(points[i] + ((y - y1) * (points[j] - points[i])) / (y2 - y1))
        }
      }
      cuts.sort((a, b) => a - b)
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        for (let x = Math.round(cuts[k]); x <= Math.round(cuts[k + 1]); x++) {
          this.set(x, y, typeof color === 'function' ? color(x, y) : color)
        }
      }
    }
  }
  line(x0, y0, x1, y1, color, r = 0.5) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t
      const c = typeof color === 'function' ? color(t, x, y) : color
      if (r <= 0.6) this.set(x, y, c)
      else this.oval(x, y, r, r, c)
    }
  }
  stroke(pts, colorFn, radiusFn) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i]
      const [x1, y1] = pts[i + 1]
      const segs = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.5))
      for (let s = 0; s <= segs; s++) {
        const local = s / segs
        const t = (i + local) / (pts.length - 1)
        const x = x0 + (x1 - x0) * local
        const y = y0 + (y1 - y0) * local
        const r = typeof radiusFn === 'function' ? radiusFn(t) : radiusFn
        const c = typeof colorFn === 'function' ? colorFn(t, x, y) : colorFn
        if (r <= 0.6) this.set(x, y, c)
        else this.oval(x, y, r, r, typeof c === 'function' ? c : () => c)
      }
    }
  }
  outline(ink = '#1a1530') {
    const toPaint = []
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.cells[y * this.w + x]) continue
        if (
          (x > 0 && this.cells[y * this.w + x - 1]) ||
          (x < this.w - 1 && this.cells[y * this.w + x + 1]) ||
          (y > 0 && this.cells[(y - 1) * this.w + x]) ||
          (y < this.h - 1 && this.cells[(y + 1) * this.w + x])
        ) {
          toPaint.push(y * this.w + x)
        }
      }
    }
    for (const idx of toPaint) this.cells[idx] = ink
    return this
  }
  paintTo(ctx, ox, oy, scale = 1, palette = PALETTE) {
    ctx.save()
    ctx.imageSmoothingEnabled = false
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; ) {
        const val = this.cells[y * this.w + x]
        let end = x + 1
        while (end < this.w && this.cells[y * this.w + end] === val) end++
        if (val) {
          ctx.fillStyle = val.startsWith('#') || val.startsWith('rgb') ? val : palette[val] || val
          ctx.fillRect(
            Math.round(ox + x * scale),
            Math.round(oy + y * scale),
            Math.round((end - x) * scale),
            Math.ceil(scale),
          )
        }
        x = end
      }
    }
    ctx.restore()
  }
  toCanvas(scale = 2, palette = PALETTE) {
    const canvas = document.createElement('canvas')
    canvas.width = this.w * scale
    canvas.height = this.h * scale
    const ctx = canvas.getContext('2d')
    this.paintTo(ctx, 0, 0, scale, palette)
    return canvas
  }
}

export function renderMatrix(rows, palette = PALETTE, scale = 2, pad = 0) {
  const height = rows.length
  const width = Math.max(...rows.map((r) => r.length))
  const canvas = document.createElement('canvas')
  canvas.width = (width + pad * 2) * scale
  canvas.height = (height + pad * 2) * scale
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  for (let y = 0; y < height; y++) {
    const line = rows[y]
    for (let x = 0; x < line.length; ) {
      const code = line[x]
      let end = x + 1
      while (line[end] === code) end++
      const color = palette[code]
      if (color) {
        c.fillStyle = color
        c.fillRect((x + pad) * scale, (y + pad) * scale, (end - x) * scale, scale)
      }
      x = end
    }
  }
  return canvas
}

export function drawMatrix(c, rows, ox, oy, palette = PALETTE) {
  for (let y = 0; y < rows.length; y++) {
    const line = rows[y]
    for (let x = 0; x < line.length; ) {
      const code = line[x]
      let end = x + 1
      while (line[end] === code) end++
      const color = palette[code]
      if (color) {
        c.fillStyle = color
        c.fillRect(ox + x, oy + y, end - x, 1)
      }
      x = end
    }
  }
}

// ---------------------------------------------------------------------------
// High-detail cel-shaded 32x32 mobs & 40x40 elites (4-dir + 4-frame animation)
// ---------------------------------------------------------------------------

const mobCache = new Map()

function buildGhostSprite(view, step, attacking) {
  const g = new PixelGrid(32, 32)
  const wave = step === 1 ? -1 : step === 3 ? 1 : 0
  // Two orbiting hitodama spirit flames behind/beside the shroud
  for (const [bx, by] of [
    [5, 13 + wave],
    [26, 15 - wave],
  ]) {
    g.oval(bx, by, 2.2, 2.6, (x, y, dx, dy) => (dy < -0.2 ? '#e0ffff' : dy < 0.35 ? '#5be8fa' : '#1b99cc'))
    g.set(bx, by - 3, '#c8ffff')
  }
  // Billowing Japanese yūrei linen shroud with cel-shaded folds
  g.oval(16, 13.5, 8.6, 8.2, (x, y, dx, dy) => {
    if (dy < -0.5 && dx < 0.3) return '#ffffff'
    if (dx > 0.45 || dy > 0.55) return '#cbc7e8'
    if (dx > 0.72) return '#9c96c7'
    return '#f6f3ff'
  })
  // Flowing wavy hem skirt (alternates cleanly across 4 frames)
  for (let i = -3; i <= 3; i++) {
    const lx = 16 + i * 2.4 + wave * 0.45
    const ly = 21 + ((i + step) % 2 === 0 ? 3.2 : 1.1)
    g.oval(lx, ly, 2.1, 3.6, (x, y, dx, dy) =>
      dy > 0.4 ? '#9e97c9' : i > 1 ? '#cbc7e8' : '#edeaff',
    )
  }
  // Subtle forehead hitaikakushi triangle spirit cloth headband on front/side
  if (view !== 'up') {
    const sx = view === 'right' ? 2 : 0
    g.line(10, 9, 22, 9, '#938bc2', 0.6)
    g.poly([14 + sx, 9, 18 + sx, 9, 16 + sx, 6], '#ffffff')
  }
  g.outline('#1a1530')
  // Expressive directional eyes
  if (view !== 'up') {
    const ex = view === 'right' ? 2 : 0
    const col = attacking ? '#58f2ff' : '#1a1530'
    g.rect(12 + ex, 14, 2, 3, col)
    g.rect(18 + ex, 14, 2, 3, col)
    if (attacking) {
      g.set(12 + ex, 14, '#ffffff')
      g.set(18 + ex, 14, '#ffffff')
    } else {
      g.set(12 + ex, 14, '#7d92e8')
      g.set(18 + ex, 14, '#7d92e8')
    }
    g.rect(15 + ex, 18, 2, 1, attacking ? '#78f5ff' : '#968ec4')
  }
  // Small floating translucent shroud tail wisps at sides
  g.set(9, 19, '#d8d4f2')
  g.set(22, 19, '#c2bce3')
  return g.toCanvas(2)
}

function buildVoltWispSprite(view, step, attacking) {
  const g = new PixelGrid(40, 40)
  const wave = step === 1 ? -1 : step === 3 ? 1 : 0
  // 3 crackling orbiting plasma orbs
  for (let i = 0; i < 3; i++) {
    const a = (step * Math.PI) / 2 + (i * Math.PI * 2) / 3
    const ox = Math.round(20 + Math.cos(a) * 14)
    const oy = Math.round(19 + Math.sin(a) * 9)
    g.oval(ox, oy, 2.2, 2.2, '#ffe45e')
    g.set(ox, oy, '#fffee0')
  }
  // Golden lightning horns
  for (const s of [-1, 1]) {
    g.poly(
      [20 + s * 6, 12, 20 + s * 10, 5, 20 + s * 14, 3, 20 + s * 11, 10, 20 + s * 13, 12],
      (x, y) => (y < 7 ? '#fff7a0' : '#ffbf2e'),
    )
    g.set(20 + s * 13, 4, '#1a1530')
  }
  // Deep indigo hooded phantom cloak
  g.oval(20, 17, 10.5, 10, (x, y, dx, dy) => {
    if (dy < -0.55) return '#b38aff'
    if (dx > 0.45 || dy > 0.5) return '#3b246b'
    return '#6a45b0'
  })
  // Jagged electric cape hem
  for (let i = -3; i <= 3; i++) {
    const lx = 20 + i * 2.9 + wave * 0.5
    const ly = 26 + ((i + step) % 2 === 0 ? 5 : 2)
    g.poly([lx - 2.3, 22, lx + 2.3, 22, lx + wave * 0.6, ly], i % 2 ? '#3b246b' : '#5e3ba0')
  }
  // Electric cyan lightning trim along lower cloak
  g.line(12, 25, 20, 27 + wave, '#5ef2ff', 0.8)
  g.line(20, 27 + wave, 28, 25, '#5ef2ff', 0.8)
  // Shadowed inner hood cavity
  if (view !== 'up') {
    const sx = view === 'right' ? 2 : 0
    g.oval(20 + sx, 17.5, 7.2, 6.2, '#21133d')
  }
  g.outline('#1a1530')
  if (view !== 'up') {
    const sx = view === 'right' ? 2 : 0
    const eyeCol = attacking ? '#ffffff' : '#ffe85c'
    g.oval(16.5 + sx, 17, 1.8, 2.3, eyeCol)
    g.oval(23.5 + sx, 17, 1.8, 2.3, eyeCol)
    g.set(16.5 + sx, 16, '#ffffff')
    g.set(23.5 + sx, 16, '#ffffff')
    // Electric cheek sparks
    g.rect(12.5 + sx, 19.5, 2, 1.5, '#ff6884')
    g.rect(25.5 + sx, 19.5, 2, 1.5, '#ff6884')
  }
  return g.toCanvas(2)
}

function buildFlowerSprite(view, step, attacking) {
  const g = new PixelGrid(32, 32)
  const lY = step === 1 ? -2 : 0
  const rY = step === 3 ? -2 : 0
  // Alternate tiny amber root feet
  g.oval(13, 26 + lY, 2.4, 1.8, (x, y, dx, dy) => (dy > 0.3 ? '#8c4c22' : '#d9913f'))
  g.oval(19, 26 + rY, 2.4, 1.8, (x, y, dx, dy) => (dy > 0.3 ? '#8c4c22' : '#d9913f'))
  // Leafy emerald stem & broad side leaves
  g.rect(14, 19, 4, 6, '#23754f')
  for (const s of [-1, 1]) {
    g.poly([16, 22, 16 + s * 6, 19, 16 + s * 9, 22, 16 + s * 5, 24], (x, y) =>
      y < 21 ? '#64d66b' : '#257d54',
    )
  }
  // 8 lush layered sunflower/kusabana petals
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + (step % 2 ? 0.08 : 0)
    const px = 16 + Math.cos(a) * 7.2
    const py = 12 + Math.sin(a) * 6.8
    g.oval(px, py, 3.6, 3.2, (x, y, dx, dy) =>
      dy < -0.3 ? '#fff3a0' : i % 2 === 0 ? '#ffcb38' : '#f2952b',
    )
  }
  // Head center: warm brown seed face on front/side, green calyx on back
  if (view === 'up') {
    g.oval(16, 12, 5.8, 5.5, (x, y, dx, dy) => (dy < -0.3 ? '#5ad167' : '#206b49'))
  } else {
    g.oval(16, 12, 5.6, 5.4, (x, y, dx, dy) => (dy < -0.3 ? '#8d5336' : dy > 0.4 ? '#4a261b' : '#6c3b28'))
  }
  g.outline('#1a1530')
  if (view !== 'up') {
    const sx = view === 'right' ? 1 : 0
    g.rect(13 + sx, 11, 1.8, 2.4, attacking ? '#ffe866' : '#1a1530')
    g.rect(18 + sx, 11, 1.8, 2.4, attacking ? '#ffe866' : '#1a1530')
    g.set(13 + sx, 11, '#fff3d6')
    g.set(18 + sx, 11, '#fff3d6')
  }
  return g.toCanvas(2)
}

function buildBrambleBloomSprite(view, step, attacking) {
  const g = new PixelGrid(40, 40)
  const lY = step === 1 ? -2 : 0
  const rY = step === 3 ? -2 : 0
  // Briar root feet
  g.oval(16, 33 + lY, 3, 2.1, '#5e352a')
  g.oval(24, 33 + rY, 3, 2.1, '#5e352a')
  // Serrated emerald-teal base leaves
  for (const s of [-1, 1]) {
    g.poly(
      [20, 27, 20 + s * 8, 22, 20 + s * 15, 25, 20 + s * 10, 29],
      (x, y) => (y < 25 ? '#58c968' : '#18523d'),
    )
    g.line(20 + s * 2, 26, 20 + s * 12, 25, '#bdff70', 0.6)
  }
  // Thorny stem
  g.rect(18, 22, 4, 10, '#1f6948')
  // 8 jagged crimson-violet carnivorous petals with pink rims & thorns
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + (step % 2 ? 0.09 : 0)
    const cx = 20 + Math.cos(a) * 9.5
    const cy = 15 + Math.sin(a) * 9
    g.oval(cx, cy, 4.4, 3.8, (x, y, dx, dy) =>
      dy < -0.35 ? '#ff8fb8' : i % 2 === 0 ? '#d9386b' : '#9c2252',
    )
    // Outer thorn tip
    g.set(20 + Math.cos(a) * 14, 15 + Math.sin(a) * 13.5, '#ffcbd9')
  }
  // Dark violet toothed core with glowing lime center
  if (view === 'up') {
    g.oval(20, 15, 7, 6.8, '#2b6e4e')
  } else {
    g.oval(20, 15, 7.2, 6.8, '#2c1442')
    g.oval(20, 16, 4.4, 3.4, attacking ? '#fffb99' : '#c0ff68')
    g.set(20, 15, '#ffffff')
  }
  g.outline('#1a1530')
  if (view !== 'up') {
    const sx = view === 'right' ? 1 : 0
    g.rect(16 + sx, 12, 2, 2, '#ffe86e')
    g.rect(22 + sx, 12, 2, 2, '#ffe86e')
  }
  return g.toCanvas(2)
}

function drawRingHalfGrid(g, cx, cy, rx, ry, front, elite) {
  const start = front ? 0 : Math.PI
  const end = front ? Math.PI : Math.PI * 2
  const steps = 28
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps
    const x = cx + Math.cos(a) * rx
    const y = cy + Math.cos(a) * rx * 0.25 + Math.sin(a) * ry
    const col = elite
      ? i % 3 === 0
        ? '#c7ffff'
        : i % 2
          ? '#4be3f7'
          : '#ffbd4a'
      : i % 3 === 0
        ? '#fff5aa'
        : '#f7b93c'
    g.oval(x, y, 1.35, 1.1, col)
  }
}

function buildPlaneSprite(view, step, attacking) {
  const g = new PixelGrid(32, 32)
  const lY = step === 1 ? -2 : 0
  const rY = step === 3 ? -2 : 0
  // Tiny fiery booster feet
  g.oval(13, 25 + lY, 2.2, 1.7, (x, y, dx, dy) => (dy > 0.2 ? '#c44b27' : '#ffcf48'))
  g.oval(19, 25 + rY, 2.2, 1.7, (x, y, dx, dy) => (dy > 0.2 ? '#c44b27' : '#ffcf48'))
  // Back half of golden Saturn ring
  drawRingHalfGrid(g, 16, 15, 12.2, 3.2 + (step % 2 ? 0.3 : 0), false, false)
  // Cel-shaded crimson-coral mini planet with craters
  g.oval(16, 14.5, 7.6, 7.4, (x, y, dx, dy) => {
    if (dx < -0.3 && dy < -0.3) return '#ffadbf'
    if (dx > 0.45 || dy > 0.45) return '#8c224c'
    if (dy > 0.1) return '#c9385a'
    return '#f05a79'
  })
  // Crater highlight rings
  g.oval(12.5, 12, 1.6, 1.2, '#b82e52')
  g.oval(19.5, 17.5, 1.3, 1, '#6e193d')
  // Front half of golden Saturn ring
  drawRingHalfGrid(g, 16, 15, 12.2, 3.2 + (step % 2 ? 0.3 : 0), true, false)
  g.outline('#1a1530')
  if (view !== 'up') {
    const sx = view === 'right' ? 1 : 0
    g.rect(13 + sx, 13, 1.8, 2.4, attacking ? '#fff5a0' : '#1a1530')
    g.rect(17.5 + sx, 13, 1.8, 2.4, attacking ? '#fff5a0' : '#1a1530')
    g.set(13 + sx, 13, '#ffffff')
    g.set(17.5 + sx, 13, '#ffffff')
  }
  return g.toCanvas(2)
}

function buildCometOrbSprite(view, step, attacking) {
  const g = new PixelGrid(40, 40)
  const lY = step === 1 ? -2 : 0
  const rY = step === 3 ? -2 : 0
  g.oval(16, 31 + lY, 2.6, 2.1, '#ff9d2e')
  g.oval(24, 31 + rY, 2.6, 2.1, '#ff9d2e')
  // Twin forked solar crown flames (grow taller while telegraphing rush!)
  const fh = attacking ? 7 : 4
  for (const s of [-1, 1]) {
    g.poly(
      [20 + s * 6, 11, 20 + s * 9, 10 - fh, 20 + s * 3, 9],
      (x, y) => (y < 10 - fh / 2 ? '#fff8b0' : '#ff5e2a'),
    )
  }
  // Back plasma ring
  drawRingHalfGrid(g, 20, 19, 14.8, 4.1 + (step % 2 ? 0.35 : 0), false, true)
  // Blazing gold-indigo comet core
  g.oval(20, 18.5, 9.8, 9.5, (x, y, dx, dy, d) => {
    if (d > 0.78) return '#c43a24'
    if (d > 0.45) return '#ff8b2b'
    if (dx < 0 && dy < 0) return '#fffde0'
    return '#ffd447'
  })
  // Indigo armored visor band
  if (view !== 'up') {
    const sx = view === 'right' ? 1.5 : 0
    g.oval(20 + sx, 18, 6.2, 3.6, '#261442')
  }
  // Front plasma ring
  drawRingHalfGrid(g, 20, 19, 14.8, 4.1 + (step % 2 ? 0.35 : 0), true, true)
  g.outline('#1a1530')
  if (view !== 'up') {
    const sx = view === 'right' ? 1.5 : 0
    const col = attacking ? '#ff6470' : '#6cf5ff'
    g.rect(16 + sx, 17, 2.5, 2, col)
    g.rect(22 + sx, 17, 2.5, 2, col)
    g.set(17 + sx, 17, '#ffffff')
    g.set(23 + sx, 17, '#ffffff')
  }
  return g.toCanvas(2)
}

export function drawMob(c, level, dir = 1, t = 0, elite = false, facing = 'right', attacking = false) {
  c.save()
  c.imageSmoothingEnabled = false
  const view = facing === 'up' ? 'up' : facing === 'down' ? 'down' : 'right'
  const flip = view === 'right' && (facing === 'left' || dir === -1)
  const step = Math.floor(Math.max(0, t) * 6) % 4
  const key = `${level}_${elite ? 1 : 0}_${view}_${step}_${attacking ? 1 : 0}`
  if (!mobCache.has(key)) {
    let canvas
    if (level === 0) canvas = elite ? buildVoltWispSprite(view, step, attacking) : buildGhostSprite(view, step, attacking)
    else if (level === 1) canvas = elite ? buildBrambleBloomSprite(view, step, attacking) : buildFlowerSprite(view, step, attacking)
    else canvas = elite ? buildCometOrbSprite(view, step, attacking) : buildPlaneSprite(view, step, attacking)
    mobCache.set(key, canvas)
  }
  const img = mobCache.get(key)
  c.scale(flip ? -1 : 1, 1)
  c.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2))
  c.restore()
}

// ---------------------------------------------------------------------------
// High-detail cel-shaded Companions, Pickups & Icons
// ---------------------------------------------------------------------------

function makeNegiCanvas() {
  const g = new PixelGrid(28, 28)
  // Lush layered green leek leaves fanning gracefully
  g.poly([12, 13, 8, 5, 11, 4, 15, 12], (x, y) => (y < 8 ? '#c2ff70' : '#4ec45d'))
  g.poly([14, 13, 15, 3, 19, 4, 17, 13], (x, y) => (y < 7 ? '#d6ff8a' : '#2f9954'))
  g.poly([16, 13, 22, 6, 23, 9, 17, 14], (x, y) => (y < 10 ? '#8ef06c' : '#24784d'))
  // Cute crisp white bulbous stalk body
  g.oval(14, 18.5, 5.2, 5.8, (x, y, dx, dy) =>
    dx > 0.45 || dy > 0.6 ? '#c8d6e8' : dx < -0.25 ? '#ffffff' : '#f4f8ff',
  )
  // Little sprout feet
  g.oval(11.5, 24, 1.8, 1.3, '#c8d6e8')
  g.oval(16.5, 24, 1.8, 1.3, '#c8d6e8')
  g.outline('#1a1530')
  g.rect(11.5, 17.5, 1.5, 2.2, '#1a1530')
  g.rect(15.5, 17.5, 1.5, 2.2, '#1a1530')
  g.set(11.5, 17.5, '#ffffff')
  g.set(15.5, 17.5, '#ffffff')
  g.set(10.5, 20, '#ffadc4')
  g.set(17, 20, '#ffadc4')
  return g.toCanvas(2)
}

function makeNoteCanvas() {
  const g = new PixelGrid(28, 28)
  // Luminous cyan-lavender twin eighth-note buddy
  g.stroke(
    [
      [11, 18],
      [11, 7],
      [21, 5],
      [21, 16],
    ],
    (t) => (t < 0.5 ? '#5aeaf5' : '#9c92ff'),
    1.8,
  )
  g.line(11, 10, 21, 8, '#36c9e0', 1.5)
  g.oval(9, 19.5, 4.2, 3.3, (x, y, dx, dy) => (dy < -0.2 ? '#c4ffff' : dy > 0.4 ? '#1598bd' : '#3adff0'))
  g.oval(19, 17.5, 4.2, 3.3, (x, y, dx, dy) => (dy < -0.2 ? '#eedbff' : dy > 0.4 ? '#6f4ec4' : '#9e7eff'))
  g.outline('#1a1530')
  g.rect(7.5, 18.5, 1.3, 2, '#1a1530')
  g.rect(10.5, 18.5, 1.3, 2, '#1a1530')
  g.set(7.5, 18.5, '#ffffff')
  g.set(10.5, 18.5, '#ffffff')
  return g.toCanvas(2)
}

function makeBigLoveCanvas() {
  const g = new PixelGrid(32, 32)
  // Soft cyan-white angel wings
  for (const s of [-1, 1]) {
    g.poly(
      [16 + s * 6, 14, 16 + s * 13, 9, 16 + s * 14, 14, 16 + s * 11, 18, 16 + s * 6, 19],
      (x, y) => (y < 13 ? '#ffffff' : y < 16 ? '#cefaff' : '#7ae3f5'),
    )
  }
  // Faceted rose-crystal heart
  g.oval(12.5, 13.5, 4.8, 4.6, (x, y, dx, dy) => (dx < -0.2 && dy < -0.2 ? '#ffe6f0' : '#ff7aa8'))
  g.oval(19.5, 13.5, 4.8, 4.6, (x, y, dx, dy) => (dx > 0.25 ? '#c42e5c' : '#ff5488'))
  g.poly([8.2, 15.2, 23.8, 15.2, 16, 25], (x, y) => (x < 15 ? '#ff7aa8' : y > 20 ? '#9e2048' : '#e83e6e'))
  g.set(11, 12, '#ffffff')
  g.set(12, 11, '#ffffff')
  g.outline('#1a1530')
  return g.toCanvas(2)
}

const SPRITES = {
  Love: {
    scale: 2,
    rows: [
      '..###...###..',
      '.#ppp#.#rrr#.',
      '#pwwpp#prrrq#',
      '#pwpprrrrrrq#',
      '#pprrrrrrrqq#',
      '.#prrrrrrqq#.',
      '..#rrrrrqq#..',
      '...#rrrqq#...',
      '....#rqq#....',
      '.....#q#.....',
      '......#......',
    ],
  },
  CuteBandage: {
    scale: 2,
    rows: [
      '..############..',
      '.#wwwwwwwwwwww#.',
      '#wwl#pppppp#lww#',
      '#wlw#ppwwpp#wlw#',
      '#www#pwwwwp#www#',
      '#wlw#ppwwpp#wlw#',
      '#wwl#pppppp#lww#',
      '.#llllllllllll#.',
      '..############..',
    ],
  },
  Song: {
    scale: 2,
    rows: [
      '.......#######..',
      '......#ttaaabb#.',
      '......#taaaaab#.',
      '......#ab#..#b#.',
      '......#ab#..#b#.',
      '..y...#ab#..#b#.',
      '.ywy..#ab#.##b#.',
      '..y..##ab#ttab#.',
      '...##taab#aabb#.',
      '..#taaaab#bbd#..',
      '..#abbbbd.###...',
      '...#bbdd#.......',
      '....####........',
    ],
  },
  Bullet: {
    scale: 2,
    rows: [
      '...##...',
      '..#pp#..',
      '.#pwwp#.',
      '#pwwwwp#',
      '#prwwrp#',
      '.#rrrr#.',
      '..#rr#..',
      '...##...',
    ],
  },
  Healing: {
    scale: 2,
    rows: [
      '.....####.....',
      '....#uuuu#....',
      '....#uvvu#....',
      '.####uvvu####.',
      '#uuuuwwwwvvvv#',
      '#uvvvwwwwvvvv#',
      '#vvggwwwwgggg#',
      '.####vggg####.',
      '....#vggg#....',
      '....#gggg#....',
      '.....####.....',
    ],
  },
  Bulk_up: {
    scale: 2,
    rows: [
      '......##......',
      '.....#yy#.....',
      '....#ywwy#....',
      '...#yooooy#...',
      '..#yoooooo#...',
      '.##ooyyooe##..',
      '####ooyyoe####',
      '....#ooee#....',
      '....#ooee#....',
      '....#eeee#....',
      '....#nnnn#....',
      '.....####.....',
    ],
  },
}

function makeBarrierCanvas() {
  const size = 76
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  const cx = size / 2
  const cy = size / 2
  const r = 31
  c.fillStyle = 'rgba(120, 240, 255, 0.14)'
  for (let y = -r; y <= r; y += 2) {
    const dx = Math.floor(Math.sqrt(r * r - y * y) / 2) * 2
    c.fillRect(cx - dx, cy + y, dx * 2, 2)
  }
  const steps = 64
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const px = Math.round((cx + Math.cos(a) * r) / 2) * 2
    const py = Math.round((cy + Math.sin(a) * r) / 2) * 2
    c.fillStyle = '#185e8c'
    c.fillRect(px - 2, py - 2, 4, 4)
  }
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const px = Math.round((cx + Math.cos(a) * r) / 2) * 2
    const py = Math.round((cy + Math.sin(a) * r) / 2) * 2
    c.fillStyle = i % 8 === 0 ? '#ffffff' : '#6ff6ff'
    c.fillRect(px - 1, py - 1, 2, 2)
  }
  for (const [dx, dy] of [
    [0, -r],
    [r, 0],
    [0, r],
    [-r, 0],
  ]) {
    c.fillStyle = '#1a1530'
    c.fillRect(cx + dx - 3, cy + dy - 1, 6, 2)
    c.fillRect(cx + dx - 1, cy + dy - 3, 2, 6)
    c.fillStyle = '#ffffff'
    c.fillRect(cx + dx - 1, cy + dy - 1, 2, 2)
  }
  return canvas
}

const barrierIconRows = [
  '..##########..',
  '.#tttttttttt#.',
  '#twaaaaaaaaat#',
  '#tawaaaaaaaab#',
  '#taaawwwwaaab#',
  '#taaawttwaaab#',
  '#tbaawwwwaaad#',
  '.#tbaaaaaaad#.',
  '.#dbbaaaabbd#.',
  '..#dbbaabbd#..',
  '...#dbbbbd#...',
  '....#dddd#....',
  '.....####.....',
]

function makeYukinoFallback() {
  const g = new PixelGrid(36, 36)
  g.oval(14.0, 8.2, 3.1, 6.2, '#ffffff')
  g.stroke(
    [
      [19.5, 13.0],
      [21.5, 7.6],
      [25.2, 6.8],
      [26.8, 10.2],
      [25.0, 12.6],
    ],
    '#ffffff',
    2.4,
  )
  g.oval(18.0, 17.5, 7.6, 5.8, '#f4fbff')
  g.oval(18.2, 26.8, 6.2, 5.0, '#eef9ff')
  g.rect(12, 21, 12, 3, '#1ca7ec')
  g.outline('#1a1530')
  g.rect(14, 16, 2, 2, '#1a1530')
  g.rect(20, 16, 2, 2, '#1a1530')
  return g.toCanvas(1)
}

const spriteCache = new Map()
const urlCache = new Map()

export async function prepareSprites(pack) {
  if (!pack || !pack.has('Yukine_Follow')) return
  const img = await pack.getImage('Yukine_Follow')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 48
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  c.drawImage(img, 0, 0, 48, 48)
  spriteCache.set('Yukine_Follow', canvas)
  urlCache.set('Yukine_Follow', pack.getBlobUrl('Yukine_Follow'))
}

export function hasSprite(name) {
  return (
    name === 'Barrier' ||
    name === 'Barrier_icon' ||
    name === 'Yukine_Follow' ||
    name === 'Negi_Follow' ||
    name === 'Note_Follow' ||
    name === 'Big_Love' ||
    Object.hasOwn(SPRITES, name)
  )
}

export function getSpriteCanvas(name) {
  if (spriteCache.has(name)) return spriteCache.get(name)
  let canvas
  if (name === 'Barrier') canvas = makeBarrierCanvas()
  else if (name === 'Barrier_icon') canvas = renderMatrix(barrierIconRows, PALETTE, 2, 0)
  else if (name === 'Yukine_Follow') canvas = makeYukinoFallback()
  else if (name === 'Negi_Follow') canvas = makeNegiCanvas()
  else if (name === 'Note_Follow') canvas = makeNoteCanvas()
  else if (name === 'Big_Love') canvas = makeBigLoveCanvas()
  else if (Object.hasOwn(SPRITES, name)) {
    const spec = SPRITES[name]
    canvas = renderMatrix(spec.rows, PALETTE, spec.scale, 0)
  } else {
    return null
  }
  spriteCache.set(name, canvas)
  return canvas
}

export function getSpriteDataUrl(name) {
  if (urlCache.has(name)) return urlCache.get(name)
  const canvas = getSpriteCanvas(name)
  if (!canvas) return null
  const url = canvas.toDataURL()
  urlCache.set(name, url)
  return url
}
