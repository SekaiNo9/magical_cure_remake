import { span, anchors, tileVariant } from './crystals.js'
import { SIZE } from './rules.js'

// Only visible tiles are painted. Each small canvas is shared between many
// world positions and uses a private random sequence, separate from combat.
const side = span / 2
const floorColors = ['#41467b', '#458762', '#1e1e46']

function rectangle(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), w, h)
}

function light(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function rock(c, x, y, r, base, face, edge) {
  rectangle(c, x - r, y + 2, 2 * r, 3, base)
  for (let dy = -r; dy <= r; dy++) {
    const a = Math.floor(Math.sqrt(r * r - dy * dy))
    const b = Math.max(1, a - Math.floor(dy * 0.32 + r * 0.2))
    rectangle(c, x - a, y + dy, 2 * a + 1, 1, base)
    if (dy < r * 0.6) rectangle(c, x - a, y + dy, Math.max(1, a + b - 1), 1, face)
    if (dy < 0) rectangle(c, x - a, y + dy, dy < -r * 0.67 ? a + 1 : 1, 1, edge)
  }
}

function crystal(c, x, y, h, lean, colors) {
  const width = Math.round(h / 5)
  for (let i = 0; i < h; i++) {
    const mid = x + Math.round(i * lean)
    const half = Math.min(width, Math.ceil((h - i) * 0.68))
    rectangle(c, mid - half, y - i, 2 * half + 1, 1, '#26234e')
    if (half === 1) continue
    const cap = h - i < width * 1.5
    rectangle(c, mid - half + 1, y - i, half, 1, cap ? '#bcebf8' : colors[0])
    rectangle(c, mid + 1, y - i, half - 1, 1, cap ? colors[0] : colors[1])
    if (i > h * 0.38 && i < h * 0.76) rectangle(c, mid - half + 1, y - i, 1, 1, colors[2])
  }
}

function cave(c, rand, variant) {
  // Staggered violet paving, with occasional chipped corners and hairline cracks.
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const x = col * 40 + (row % 2) * 20
      const y = row * 20
      rectangle(c, x, y, 40, 20, '#303461')
      rectangle(c, x + 1, y + 1, 39, 19, ['#3b4274', '#41487e', '#41477b'][rand(3)])
      rectangle(c, x + 2, y + 1, 36, 1, '#545994')
      rectangle(c, x, y + 18, 1 + rand(3), 2, '#343a69')
      if (rand(3)) {
        const start = x + 3 + rand(30)
        rectangle(c, start, y + 2, 2, 2, '#343a69')
        rectangle(c, start + 2, y + 4, 2, 2, '#343a69')
        rectangle(c, start + 1, y + 6, 1, rand(6) + 1, '#343a69')
      }
    }
  }
  const [x, y] = anchors[variant]
  const colors =
    variant % 3 === 0 ? ['#ad8bdf', '#6955b4', '#eac6ff'] : ['#57bddd', '#476ac2', '#99f6ef']
  light(c, x, y - 13, 30, colors[0] + '86')
  crystal(c, x - 6, y, 17, -0.43, colors)
  crystal(c, x + 5, y - 3, 16, 0.64, colors)
  crystal(c, x, y, 22 + rand(9), 0.15, colors)
  for (let i = 0; i < 7; i++)
    rock(c, x - 16 + rand(30), y + rand(5), 2 + rand(3), '#282451', '#525486', '#818bc5')
  for (let i = 0; i < 15; i++) {
    const u = rand(150) + 5,
      v = rand(150) + 5
    rectangle(c, u, v, 3, 2, '#35375f')
    rectangle(c, u, v - 1, 2, 1, '#767cc3')
  }
}

function flower(c, x, y, color) {
  rectangle(c, x - 1, y, 2, 5, '#235d4a')
  rectangle(c, x, y + 2, 3, 1, '#89c562')
  rectangle(c, x - 2, y - 1, 5, 3, color)
  rectangle(c, x - 1, y - 2, 3, 5, color)
  rectangle(c, x, y, 1, 1, '#ed9e40')
}

function meadow(c, rand, variant) {
  for (let i = 0; i < 36; i++) {
    const x = 20 + rand(120),
      y = 20 + rand(120)
    const color = i % 2 ? '#53915f' : '#40815d'
    for (let j = 0; j < 10; j++) rectangle(c, x - 15 + rand(20), y - 8 + rand(14), 12, 3, color)
  }
  for (let i = 0; i < 165; i++) {
    const x = rand(158),
      y = rand(158)
    const color = i % 2 ? '#34745a' : '#74ad5d'
    rectangle(c, x, y, 3, 1, color)
    rectangle(c, x + 2, y - 2, 1, 2, color)
    if (i % 4 === 0) rectangle(c, x - 1, y - 1, 1, 1, color)
  }
  const x = 30 + rand(100),
    y = 26 + rand(100)
  if (variant % 2) {
    for (let j = 0; j < 8; j++) {
      const u = x - 13 + rand(27),
        v = y - 7 + Math.floor(j / 2) * 5
      rock(c, u, v, 6 + rand(5), '#225646', '#297157', '#569954')
      for (let k = 0; k < 7; k++) {
        const a = u + rand(13) - 7,
          b = v - 5 + rand(8)
        rectangle(c, a, b, 3, 1, '#5ea454')
        rectangle(c, a + 2, b - 1, 2, 1, '#87b859')
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const color = ['#ffb5bf', '#ffe59e', '#f6f3e5'][rand(3)]
    flower(c, x - 21 + rand(43), y - 10 + rand(26), color)
  }
  for (let i = 0; i < 4; i++) flower(c, 5 + rand(150), 5 + rand(145), '#f5e2be')
}

function space(c, rand, variant) {
  const x = 47 + rand(67),
    y = 45 + rand(67)
  light(c, x, y, 43, variant % 2 ? '#76399999' : '#3067aa80')
  for (let i = 0; i < 160; i++) {
    const u = rand(side),
      v = rand(side)
    rectangle(c, u, v, 1, 1, ['#645c9b', '#b6abdf', '#9c95d2'][rand(3)])
    if (i % 47 === 0) {
      light(c, u, v, 7, '#b79fea88')
      rectangle(c, u - 2, v, 5, 1, '#a6a3f8')
      rectangle(c, u, v - 2, 1, 5, '#d8cdff')
    }
  }
  if (variant % 3 === 0) {
    for (let i = 0; i < 4; i++) {
      const u = x + rand(36) - 18,
        v = y + rand(22) - 11
      const r = i === 3 ? 10 : 3 + rand(4)
      rock(c, u, v, r, '#252450', '#4e497a', '#9888b4')
      rock(c, u - 1, v - 1, Math.floor(r / 3), '#7c6a9e', '#36315d', '#26234d')
    }
  } else {
    for (let i = 0; i < 19; i++) {
      rectangle(c, x + i, y - Math.floor(i / 2), 1, 1, '#8a99f6')
      rectangle(c, x + i, y - Math.floor(i / 2) + 1, 1, 1, '#625397')
    }
    rectangle(c, x - 1, y, 3, 2, '#e9deff')
  }
}

function makeTile(level, variant) {
  let seed = (variant + 19) * (level + 1) * 197
  const rand = (limit) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * limit)
  const tile = document.createElement('canvas')
  tile.width = tile.height = side
  const c = tile.getContext('2d')
  rectangle(c, 0, 0, side, side, floorColors[level])
  const paint = [cave, meadow, space][level]
  paint(c, rand, variant)
  return tile
}

export class Terrain {
  constructor() {
    this.tiles = new Map()
  }
  draw(c, level, image, cam, t) {
    const top = cam.y + 73
    const height = 541
    const x1 = Math.floor(cam.x / span)
    const y1 = Math.floor(top / span)
    for (let y = y1; y * span < top + height; y++) {
      for (let x = x1; x * span < cam.x + cam.width; x++) {
        const variant = tileVariant(x, y)
        const key = level * 17 + variant
        if (!this.tiles.has(key)) this.tiles.set(key, makeTile(level, variant))
        c.drawImage(this.tiles.get(key), x * span, y * span, span, span)
      }
    }
    // Subtle overlay from the original map so the crisp pixel tiles lead cleanly.
    const scale = image.width / SIZE
    c.save()
    c.globalAlpha = [0.08, 0.08, 0.1][level]
    c.drawImage(
      image,
      cam.x * scale,
      top * scale,
      cam.width * scale,
      height * scale,
      cam.x,
      top,
      cam.width,
      height,
    )
    // Crisp pixel-art summoning emblem at world center (2500, 2500).
    const cx = SIZE / 2
    const cy = SIZE / 2
    if (
      cx > cam.x - 160 &&
      cx < cam.x + cam.width + 160 &&
      cy > top - 160 &&
      cy < top + height + 160
    ) {
      const ringColors = ['#7be8ff', '#ffe280', '#d8a6ff']
      const accent = ringColors[level]
      c.globalAlpha = 0.52 + 0.12 * Math.sin(t * 2)
      for (const rad of [112, 82]) {
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2 + (rad === 112 ? t * 0.12 : -t * 0.18)
          const px = Math.round((cx + Math.cos(a) * rad) / 4) * 4
          const py = Math.round((cy + Math.sin(a) * rad) / 4) * 4
          rectangle(c, px - 2, py - 2, 4, 4, i % 6 === 0 ? '#ffffff' : accent)
        }
      }
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4
        const px = Math.round((cx + Math.cos(a) * 97) / 4) * 4
        const py = Math.round((cy + Math.sin(a) * 97) / 4) * 4
        rectangle(c, px - 4, py - 4, 8, 8, accent)
      }
    }
    for (let i = 0; i < 92; i++) {
      const x = (i * 653 + 47) % SIZE,
        y = (i * 1201 + 73) % SIZE
      if (x < cam.x - 24 || x > cam.x + cam.width + 24 || y < top - 24 || y > top + height + 24)
        continue
      c.globalAlpha = 0.45 + 0.33 * Math.sin(i + t * 3)
      const dx = Math.round(10 * Math.cos(t + i))
      const dy = Math.round(13 * Math.sin(i + t))
      const color = ['#abf3ff', '#ffed9e', '#e7d9ff'][level]
      rectangle(c, x + dx - 3, y + dy, 8, 2, color)
      rectangle(c, x + dx, y + dy - 3, 2, 8, color)
    }
    c.globalAlpha = 1
    c.lineWidth = 12
    c.strokeStyle = '#1d1f42'
    c.strokeRect(0, 0, SIZE, SIZE)
    c.lineWidth = 3
    c.strokeStyle = ['#afa1ff', '#e0df8d', '#819def'][level]
    c.strokeRect(7, 7, SIZE - 14, SIZE - 14)
    c.restore()
  }
}
