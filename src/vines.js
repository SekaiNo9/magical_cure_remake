import { confine, distance, move, tick } from './rules.js'

// Vines are fixtures. They never take a slot in an enemy wave, move with
// the camera, deal contact/reflect damage, or count as kills.
export function plant(at, angle, radius) {
  const v = { vine: true, x: at.x, y: at.y, r: 24, hp: 74, maxHp: 74, flash: 0, grabbing: false }
  move(v, angle, radius)
  confine(v)
  return v
}
export function growVines(w, dt) {
  tick(w, dt, ['growth'])
  for (const v of w.vines) tick(v, dt, ['flash'])
  if (w.growth) return
  w.growth = 7.5
  const p = w.player
  w.vines = w.vines.filter((v) => v.grabbing || distance(p, v) < 820)
  const angle = p.move ? p.direction : w.time * 0.67
  for (const offset of [0, 2.12, -2.12]) {
    if (w.vines.length >= 5) break
    const v = plant(p, angle + offset, offset ? 285 : 198)
    if (
      distance(v, p) < 170 ||
      distance(v, w.boss) < 125 ||
      w.vines.some((other) => distance(other, v) < 218)
    )
      continue
    w.vines.push(v)
  }
}

export function bindVines(w, dashing) {
  const p = w.player
  for (const v of w.vines) {
    if (v.hp <= 0 || (!v.grabbing && distance(p, v) > 104)) continue
    if (dashing) w.damage(v, v.hp, false)
    else v.grabbing = true
  }
  return w.vines.find((v) => v.grabbing && v.hp > 0)
}
