import { drawMiku } from './miku.js'
import { clamp, collapseRadius, collapseDuration, countdown, dashDuration } from './rules.js'
import { chargeTime } from './rush.js'
import { ring, glow, star } from './creatures.js'

const tau = Math.PI * 2
const danger = '#ff4463'
const edge = '#290e28'

// Draw paths in world coordinates even if the caster is outside the camera.
export function dangerZone(c, enemy, t) {
  const r = enemy.rush
  c.save()
  if (r) {
    c.beginPath()
    c.moveTo(r.startX, r.startY)
    c.lineTo(r.x, r.y)
    c.lineCap = 'round'
    c.strokeStyle = r.left ? '#ff204b39' : '#ffddad99'
    c.lineWidth = r.width * 2
    c.stroke()
    if (r.tracking) {
      c.setLineDash([12, 9])
      c.lineDashOffset = -t * 40
    }
    c.strokeStyle = r.tracking ? '#ffab9e' : '#fff395'
    c.lineWidth = r.tracking ? 3 : 5
    c.stroke()
    c.setLineDash([])
    c.translate(r.x, r.y)
    c.fillStyle = '#e61b4340'
    c.beginPath()
    c.arc(0, 0, r.radius, 0, tau)
    c.fill()
    ring(c, 0, 0, r.radius, edge, 7)
    ring(c, 0, 0, r.radius, r.tracking ? danger : '#fff395', 4)
    ring(c, 0, 0, r.radius * (1 - r.left / chargeTime), '#ffd398', 3)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#ffdfbb'
      c.fillRect(r.radius - 11, -2, 20, 4)
      if (!r.tracking) c.fillRect(r.radius - 11, -10, 4, 20)
      c.rotate(Math.PI / 2)
    }
    if (!r.left) {
      glow(c, enemy.x - r.x, enemy.y - r.y, enemy.r * 2.5, '#ff7f38')
    }
  } else if (enemy.collapse) {
    c.translate(enemy.x, enemy.y)
    glow(c, 0, 0, collapseRadius * 1.4, '#0f001c')
    ring(c, 0, 0, collapseRadius, danger, 5)
    ring(c, 0, 0, collapseRadius, '#ffdf9c', 4, tau * (1 - enemy.collapse / collapseDuration))
    for (let i = 0; i < 46; i++) {
      const d = (i * 0.39 + t * 0.9) % 1
      c.rotate(tau / 46)
      c.fillStyle = i % 3 ? '#ff8175' : '#fff1ca'
      c.fillRect(55 + (1 - d) * 445, 0, 7 + (1 - d) * 36, 2)
    }
  }
  c.restore()
}

export function dangerTimer(c, e, cam, previous) {
  const left = e.collapse || e.rush?.left
  if (!left) return
  const target = e.rush || e
  const half = 122
  const width = 2 * (half - 4)
  let x = clamp(target.x - cam.x, half + 8, cam.width - half - 8) + cam.x
  const offset = e.collapse ? 128 : e.rush.radius + 34
  let y =
    clamp(
      target.y - cam.y - offset < 100 ? target.y - cam.y + offset : target.y - cam.y - offset,
      108,
      575,
    ) + cam.y
  // At most one elite can charge alongside Sun. Leave room for both
  // countdowns and for the minimap at the upper right.
  if (y - cam.y < 260) x = Math.min(x, cam.x + cam.width - half - 142)
  if (previous && Math.abs(previous.x - x) < half * 2 + 6 && Math.abs(previous.y - y) < 44)
    y = previous.y + (previous.y - cam.y > 525 ? -46 : 46)
  const name = e.collapse ? 'Lõi sao' : e.boss ? 'Sun' : 'CometOrb'
  const state = e.rush ? (e.rush.tracking ? ' · Đang bám' : ' · Đã chốt') : ''
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.fillStyle = edge
  c.fillRect(-half, -24, half * 2, 38)
  c.fillStyle = '#76182e'
  c.fillRect(-width / 2, 2, width, 8)
  c.fillStyle = danger
  c.fillRect(-width / 2, 2, width * (1 - left / (e.collapse ? collapseDuration : chargeTime)), 8)
  if (e.rush) {
    // The marker on the charge bar shows when aiming stops.
    c.fillStyle = '#fff395'
    c.fillRect(Math.round(width * (0.5 - e.rush.lockTime / chargeTime)) - 2, 0, 4, 12)
  }
  c.fillStyle = '#fff5d6'
  c.font = 'bold 17px "Segoe UI",sans-serif'
  c.textAlign = 'center'
  c.fillText(name + state + ' · ' + countdown(left) + ' s', 0, -4, width)
  c.restore()
  return { x, y }
}

export function crackedPlanet(c, progress) {
  glow(c, 0, 0, 40, '#ff357a')
  c.fillStyle = edge
  c.fillRect(-14, -10, 28, 20)
  c.fillRect(-10, -14, 20, 28)
  c.fillStyle = '#ad2756'
  c.fillRect(-12, -8, 24, 16)
  c.fillRect(-8, -12, 16, 24)
  c.fillStyle = '#ff7490'
  c.fillRect(-9, -7, 5, 4)
  ring(c, 0, 0, 16, '#ffbf74', 2, Math.PI)
  c.fillStyle = '#fff5a5'
  const gap = 1 + Math.floor(progress * 4)
  for (let j = 0; j < 6; j++) c.fillRect((j % 2) * 3 - 3, -12 + j * 4, gap, 4)
}

export function fragments(c, r, age, reduced, solar) {
  const u = reduced ? 0.68 : Math.sqrt(age)
  glow(c, 0, 0, r * (0.72 + u * 0.5), solar ? '#ff842d' : '#ff4279', 0.85)
  ring(c, 0, 0, r * u, '#ffdf95', solar ? 8 : 3)
  ring(c, 0, 0, r * u * 0.69, '#ff6781', 3)
  for (let i = 0; i < (solar ? 32 : 14); i++) {
    const a = i * 2.4,
      d = r * (0.3 + (i % 5) * 0.18) * u
    const s = (solar ? 12 : 7) * (1 - age * 0.7)
    const x = Math.round(Math.cos(a) * d),
      y = Math.round(Math.sin(a) * d)
    c.fillStyle = edge
    c.fillRect(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2)
    c.fillStyle = i % 2 ? '#ff547a' : '#ffb24d'
    c.fillRect(x - s / 2, y - s / 2, s, s)
    if (i % 3 === 0) star(c, x + 6, y - 6, s, '#fff7c5')
  }
}

export function dashTrail(c, fx, age, reduced) {
  const { dx = 0, dy = 0, angle, duration } = fx
  const end = Math.hypot(dx, dy)
  if (reduced || end < 2) return
  const elapsed = age * duration
  const opacity = c.globalAlpha
  // Trace the path actually travelled, including dashes stopped by the walls.
  for (let i = 1; i <= 3; i++) {
    const lag = i * 0.037
    const at = elapsed - lag
    if (at <= 0 || at >= dashDuration) continue
    const u = at / Math.min(dashDuration, elapsed)
    c.save()
    c.translate(Math.round(dx * u), Math.round(dy * u))
    c.globalAlpha = opacity * (0.55 - 0.12 * i)
    drawMiku(c, { angle, dash: dashDuration - at })
    c.restore()
  }
  c.rotate(Math.atan2(dy, dx))
  for (let i = -2; i <= 2; i++) {
    const length = Math.min(end, (1 - age) * (164 - Math.abs(i) * 23))
    c.fillStyle = i % 2 ? '#ff9bc9' : '#8efcf5'
    c.fillRect(Math.round(end - length), i * 9, Math.max(0, length - 16), 3)
    star(c, end - length, i * 9, 3, '#fff7cc')
  }
  if (elapsed >= dashDuration) {
    const u = (elapsed - dashDuration) / (duration - dashDuration)
    c.translate(end, 0)
    c.scale(0.45, 1)
    ring(c, 0, 0, 28 + u * 32, '#a1fff3', 4)
  }
}
