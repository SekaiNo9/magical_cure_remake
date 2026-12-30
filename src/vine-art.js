import { PixelGrid } from './pixel-art.js'

const roots = new Map()
const ink = '#1a1530'
const leafDark = '#174b3b'
const leafMid = '#257d54'
const leafHi = '#56c75d'
const lime = '#c4ff70'
const petDark = '#8e2147'
const petMid = '#e4486f'
const petHi = '#ff9ab5'
const barkDark = '#4a2b25'
const barkMid = '#784836'
const barkHi = '#a86e4f'

// High-detail cel-shaded carnivorous briar plant matching the upgraded Diona boss palette.
function rootSprite(open, flash) {
  const key = Number(open) + 2 * Number(flash)
  if (roots.has(key)) return roots.get(key)
  const g = new PixelGrid(40, 40)
  const pDark = flash ? '#ffccd8' : petDark
  const pMid = flash ? '#fff0e6' : petMid
  const pHi = flash ? '#ffffff' : petHi
  const lMid = flash ? '#d8ffd0' : leafMid
  const lHi = flash ? '#f4ffe0' : leafHi

  // Gnarled briar base roots gripping the grass
  for (const s of [-1, 1]) {
    g.stroke(
      [
        [20, 29],
        [20 + s * 6, 30],
        [20 + s * 12, 33],
        [20 + s * 16, 32],
      ],
      (t) => (t < 0.55 ? barkMid : barkDark),
      (t) => 2.6 - t * 1.4,
    )
    g.line(20 + s * 5, 29, 20 + s * 11, 31, barkHi, 0.7)
    // Broad serrated emerald leaves with vein highlights
    g.poly(
      [
        20 + s * 2, 27,
        20 + s * 7, 20,
        20 + s * 15, 19,
        20 + s * 17, 17,
        20 + s * 16, 23,
        20 + s * 11, 27,
        20 + s * 5, 28,
      ],
      (x, y) => (y > 24 ? leafDark : Math.abs(x - 20) > 12 ? lHi : lMid),
    )
    g.line(20 + s * 4, 25, 20 + s * 14, 20, lime, 0.55)
    // Small crimson thorns on root arms
    g.set(20 + s * 9, 28, pMid)
    g.set(20 + s * 13, 30, pMid)
  }

  // Twisted woody stalk
  g.stroke(
    [
      [19, 30],
      [22, 24],
      [19, 19],
      [20, 14],
    ],
    (t) => (t < 0.4 ? barkDark : barkMid),
    (t) => 2.9 - t * 0.6,
  )
  g.line(21, 25, 19, 19, barkHi, 0.8)

  // Carnivorous petals & bud (closed when waiting, flared toothed maw when grabbing!)
  const spread = open ? 11 : 6
  for (const s of [-1, 1]) {
    g.poly(
      [
        20, 19,
        20 + s * spread, 15,
        20 + s * (spread + 1), open ? 8 : 5,
        20 + s * (spread - 4), open ? 9 : 6,
        20 + s * 2, 11,
      ],
      (x, y) => (y > 14 ? pDark : y < 8 ? pHi : pMid),
    )
    g.line(20 + s * (spread - 1), open ? 10 : 7, 20 + s * (spread - 3), 13, pHi, 0.7)
    g.set(20 + s * (spread - 1), open ? 10 : 7, '#fff6df')
  }
  g.oval(20, 12.5, open ? 7.2 : 6.0, open ? 6.8 : 7.0, (x, y, dx, dy) =>
    dy > 0.45 ? pDark : dy < -0.45 ? pHi : pMid,
  )
  // Dark toothed inner flytrap maw
  g.oval(20, 13.5, open ? 5.2 : 3.8, open ? 3.8 : 2.3, '#251436')
  if (open) {
    // Glowing lime core & fangs
    g.oval(20, 14, 2.8, 1.8, lime)
    g.set(20, 13.5, '#fffbe0')
    for (const tx of [16, 18, 22, 24]) {
      g.set(tx, 11, '#fff5dc')
      g.set(tx, 16, '#fff5dc')
    }
  } else {
    g.rect(17, 13, 2, 1, '#fff07c')
    g.rect(21, 13, 2, 1, '#fff07c')
  }
  g.rect(18, 6.5, 4, 1, '#fff0e6')
  // Side calyx sepals
  g.line(16, 19, 10, 16, lMid, 1.1)
  g.line(24, 19, 30, 16, lMid, 1.1)

  const sprite = g.outline(ink).toCanvas(2)
  roots.set(key, sprite)
  return sprite
}

function stem(c) {
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const [color, width] of [
    [ink, 9],
    [leafDark, 6],
    [lime, 2],
  ]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
}

function sprout(c, x, y, d) {
  c.fillStyle = ink
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + d * 3, y - 9)
  c.lineTo(x + d * 14, y - 12)
  c.lineTo(x + d * 11, y - 3)
  c.closePath()
  c.fill()
  c.fillStyle = leafMid
  c.fillRect(x + (d === 1 ? 3 : -10), y - 7, 7, 4)
  c.fillStyle = lime
  c.fillRect(x + (d === 1 ? 7 : -11), y - 9, 4, 3)
}

export function drawVine(c, vine, player, t, front = false) {
  if (!vine.hp || (front && !vine.grabbing)) return
  const x = Math.round(vine.x)
  const y = Math.round(vine.y)
  const px = Math.round(player.x)
  const py = Math.round(player.y) + 27
  const sign = x < px ? -1 : 1
  c.save()
  if (front) {
    c.translate(px, py)
    c.scale(sign * 0.88, 0.86)
    c.beginPath()
    c.moveTo(16, 6)
    c.bezierCurveTo(21, -3, -15, 13, -15, 3)
    c.bezierCurveTo(-15, -5, 17, 0, 14, -8)
    c.bezierCurveTo(11, -14, -6, -5, -12, -10)
    stem(c)
    sprout(c, 13, -5, 1)
    sprout(c, -13, 4, -1)
  } else {
    if (vine.grabbing) {
      const midX = (x + px) / 2
      const midY = (y + py + 14) / 2
      const wave = 4 * Math.sin(t * 4)
      c.beginPath()
      c.moveTo(x, y + 14)
      c.bezierCurveTo(x - sign * 24, y - 17 + wave, midX, midY + 28 - wave, px + sign * 16, py + 6)
      stem(c)
      const leafX = (4 * x + 3 * midX + px - 56 * sign) / 8
      const leafY = (4 * y + 3 * midY + py + 53) / 8
      sprout(c, Math.round(leafX), Math.round(leafY), -sign)
    }
    c.fillStyle = '#0d243a80'
    c.beginPath()
    c.ellipse(x, y + 24, 32, 8, 0, 0, Math.PI * 2)
    c.fill()
    c.imageSmoothingEnabled = false
    c.drawImage(rootSprite(vine.grabbing, !!vine.flash), x - 40, y - 40)
    if (vine.hp < vine.maxHp) {
      c.fillStyle = ink
      c.fillRect(x - 20, y - 40, 40, 6)
      c.fillStyle = '#ffbb5e'
      c.fillRect(x - 18, y - 38, Math.ceil((36 * vine.hp) / vine.maxHp), 2)
    }
  }
  c.restore()
}
