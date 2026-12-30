import { SIZE, clamp, confine, move, center, distance, heading } from './rules.js'

// Base of each cluster in the original 160px cave tiles. Rendering and
// collision share these coordinates. One tile represents 320 world units.
export const span = 320
export const anchors = [
  [33, 125],
  [79, 60],
  [106, 79],
  [113, 70],
  [76, 126],
  [77, 86],
  [128, 72],
  [41, 110],
  [128, 68],
  [75, 59],
  [40, 70],
  [98, 57],
  [72, 58],
  [70, 73],
  [52, 84],
  [67, 81],
  [128, 50],
]
export const tileVariant = (x, y) => (x * 709 + y * 911 + x * y * 13) % anchors.length
const columns = Math.ceil(SIZE / span)
const radius = 31
const walls = Array.from({ length: columns * columns }, (_, i) => {
  const col = i % columns,
    row = Math.floor(i / columns)
  const [x, y] = anchors[tileVariant(col, row)]
  return { x: col * span + x * 2, y: row * span + y * 2 - 20, r: radius }
})

// Query just the cells crossed by the actor or the projectile segment.
function touching(a, r, fromX = a.x, fromY = a.y) {
  const extent = r + radius,
    dx = a.x - fromX,
    dy = a.y - fromY
  const left = Math.max(0, Math.floor((Math.min(fromX, a.x) - extent) / span))
  const right = Math.min(columns - 1, Math.floor((Math.max(fromX, a.x) + extent) / span))
  const top = Math.max(0, Math.floor((Math.min(fromY, a.y) - extent) / span))
  const bottom = Math.min(columns - 1, Math.floor((Math.max(fromY, a.y) + extent) / span))
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const b = walls[y * columns + x]
      const u =
        dx || dy ? clamp(((b.x - fromX) * dx + (b.y - fromY) * dy) / (dx * dx + dy * dy), 0, 1) : 0
      const sx = b.x - fromX - u * dx,
        sy = b.y - fromY - u * dy
      if (sx * sx + sy * sy < extent * extent - 1e-6) return b
    }
  return null
}

export function crystalBlocks(a, fromX, fromY) {
  return !!touching(a, a.r, fromX, fromY)
}

export function clearCrystal(a, r = a.r, steer = false) {
  for (let pass = 0; pass < 4; pass++) {
    const wall = touching(a, r)
    if (!wall) return
    // Keep the tangential part of each step so walking along an edge
    // slides. Help pursuing enemies turn when approaching head-on.
    let angle = Math.atan2(a.y - wall.y, a.x - wall.x)
    if (steer) {
      const cross = Math.sin(a.lookAngle - angle)
      angle += (cross < 0 ? -1 : 1) * 0.013
    }
    const reach = wall.r + r
    // Where a crystal crosses Pycachu's leash, stay on the nearest
    // intersection of the two circles, including the landing preview.
    if (a.boss) {
      const d = distance(wall, center)
      const limit = (reach * reach + d * d - 470 * 470) / (2 * reach * d)
      const inward = heading(wall, center)
      if (Math.cos(angle - inward) < limit) {
        angle = inward + (Math.sin(angle - inward) < 0 ? -1 : 1) * Math.acos(Math.min(1, limit))
      }
    }
    a.x = clamp(wall.x + Math.cos(angle) * reach, r, SIZE - r)
    a.y = clamp(wall.y + Math.sin(angle) * reach, r, SIZE - r)
    // Slide along the map edge instead of jumping across a cluster.
    if (touching(a, r) === wall) {
      if (a.x === r || a.x === SIZE - r) {
        const offset = Math.sqrt(Math.max(0, reach ** 2 - (a.x - wall.x) ** 2))
        a.y = wall.y + (a.y < wall.y ? -offset : offset)
        if (a.y < r || a.y > SIZE - r) a.y = 2 * wall.y - a.y
      } else {
        const offset = Math.sqrt(Math.max(0, reach ** 2 - (a.y - wall.y) ** 2))
        a.x = wall.x + (a.x < wall.x ? -offset : offset)
        if (a.x < r || a.x > SIZE - r) a.x = 2 * wall.x - a.x
      }
    }
  }
}

export function movePlayer(p, angle, length, level) {
  if (level !== 0) {
    move(p, angle, length)
    return
  }
  const steps = Math.max(1, Math.ceil(length / 10))
  for (let i = 0; i < steps; i++) {
    move(p, angle, length / steps)
    confine(p)
    clearCrystal(p)
  }
}
