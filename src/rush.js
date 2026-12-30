import { clamp, distance, SIZE } from './rules.js'

export const chargeTime = 2
export const eliteRange = 430
const travelTime = 0.3

function aim(e, player) {
  const rush = e.rush
  const dx = player.x - rush.startX,
    dy = player.y - rush.startY
  const scale = Math.min(1, rush.range / (Math.hypot(dx, dy) || 1))
  rush.x = clamp(rush.startX + dx * scale, e.r, SIZE - e.r)
  rush.y = clamp(rush.startY + dy * scale, e.r, SIZE - e.r)
}

export function startRush(e, w) {
  const range = e.boss ? Infinity : eliteRange
  if (distance(e, w.player) > range) return false
  e.rush = {
    startX: e.x,
    startY: e.y,
    range,
    left: chargeTime,
    flight: 0,
    tracking: true,
    lockTime: !e.boss ? 0.7 : e.phase === 2 ? 0.3 : 0.5,
    width: e.boss ? 54 : 23,
    radius: e.boss ? 104 : 52,
    power: e.boss ? w.bossPower : Math.round(w.rule.atk * 2),
    hit: false,
  }
  aim(e, w.player)
  return true
}

export function advanceRush(e, w, dt) {
  const p = w.player,
    rush = e.rush
  if (rush.left > 0) {
    rush.left = rush.left <= dt + 1e-8 ? 0 : rush.left - dt
    // Sample the last position on the lock frame, never again in flight.
    if (rush.tracking) {
      aim(e, p)
      if (rush.left <= rush.lockTime + 1e-8) rush.tracking = false
    }
    if (!rush.left) e.attacking = travelTime
    return
  }
  const oldX = e.x,
    oldY = e.y
  rush.flight = Math.min(travelTime, rush.flight + dt)
  const progress = Math.min(1, rush.flight / travelTime + 1e-9)
  e.x = rush.startX + (rush.x - rush.startX) * progress
  e.y = rush.startY + (rush.y - rush.startY) * progress

  // Swept disc: a full-map rush can cover several character widths in one tick.
  const dx = e.x - oldX,
    dy = e.y - oldY
  const u = clamp(((p.x - oldX) * dx + (p.y - oldY) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  const crossed = Math.hypot(oldX + u * dx - p.x, oldY + u * dy - p.y) <= rush.width + p.r
  if (!rush.hit && (crossed || (progress === 1 && distance(e, p) <= rush.radius + p.r))) {
    rush.hit = true
    w.hurt(rush.power)
  }
  if (progress === 1) {
    w.fx('fireburst', e, rush.radius, '', 0.36)
    e.rush = null
    e.recovery = 0.38
  }
}
