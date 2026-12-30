import { World } from '../src/world.js'
export const seeds = [3, 17, 8]
// Give Space time to collect notes before seeking to the end of the song.
export const introSteps = [50, 50, 650]
export function play(w, i) {
  const p = w.player,
    b = w.boss
  const length = (e) => Math.hypot(e.x - p.x, e.y - p.y)
  const nearby = w.enemies.slice(1).sort((a, b) => length(a) - length(b))[0]
  let skill
  if (
    !b.sleep &&
    p.lp >= 80 &&
    !p.cooldown.K &&
    !b.collapse &&
    !b.recovering &&
    (w.level < 2 || p.shield > 0)
  )
    skill = 'K'
  else if (p.lp >= 35 && p.shield <= 1 && !p.cooldown.J) skill = 'J'
  const a = i / 11
  const target = { x: 2500 + Math.cos(a) * 215, y: 2500 + Math.sin(a) * 200 }
  // Stay at each dream's intended combat range:
  //   D1 Pycachu: Hit & Run mid-range (~205 px) away from close shock ring
  //   D2 Diona:   Strafe & interrupt heal / solar absorption
  //   D3 Sun:     Wider kite (~250 px, retreat on pull/collapse)
  if (!b.sleep) {
    const angle = Math.atan2(p.y - b.y, p.x - b.x)
    const radius =
      w.level === 2 && (b.skill === 2 || b.recovering > 0)
        ? 460
        : w.level === 0
          ? b.hp < b.maxHp / 2 && b.skill === 3
            ? 145
            : 205
          : w.level === 2
            ? 240
            : 185
    target.x = b.x + radius * Math.cos(angle + 0.45)
    target.y = b.y + radius * Math.sin(angle + 0.45)
  }
  const root = w.vines.find((v) => v.grabbing)
  const interrupting = !b.sleep && (b.solarChannel > 0 || (w.level === 1 && b.skill === 2))
  const aim = root || (interrupting ? b : b.sleep ? nearby : b)
  const aligning = !!aim && p.shoot < 0.099 && !p.beam
  const spot = aligning || skill === 'K' ? aim : target
  const angle = (Math.round((Math.atan2(spot.y - p.y, spot.x - p.x) * 4) / Math.PI) * Math.PI) / 4
  let dx = Math.round(Math.cos(angle)),
    dy = Math.round(Math.sin(angle))
  if (skill === 'K' && angle !== p.angle) skill = undefined
  if (p.beam || skill === 'K') dx = dy = 0
  if (root && !p.beam) {
    if (p.notes && !p.cooldown.Space) skill = 'Space'
    else {
      skill = skill === 'K' ? undefined : skill
      dx = dy = 0
    }
  }
  if (b.collapse) {
    skill =
      b.collapse <= 0.21 && p.notes && !p.cooldown.Space
        ? 'Space'
        : !p.shield && p.lp >= 35 && !p.cooldown.J
          ? 'J'
          : undefined
    dx = 1
    dy = 0
  } else if (
    b.rush &&
    b.rush.left < 0.17 &&
    !b.rush.flight &&
    !p.dash &&
    (p.notes > 1 || (b.phase === 2 && p.notes)) &&
    !p.cooldown.Space
  ) {
    skill = 'Space'
    dx = Math.abs(b.x - p.x) > Math.abs(b.y - p.y) ? 0 : 1
    dy = dx ? 0 : 1
  }
  return { dx, dy, skill }
}
export function replay(level, seek = false) {
  let seed = seeds[level]
  const w = new World(
    level,
    'Negi',
    () => {},
    () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  )
  if (seek) w.bossIn = introSteps[level] / 10 + 0.01
  const inputs = [],
    seen = new Set()
  for (let i = 0; i < 3500 && !w.result; i++) {
    const input = play(w, i)
    inputs.push({ ...input })
    for (let k = 0; k < 6; k++) {
      w.step(1 / 60, input)
      input.skill = null
      if (w.boss.skill) seen.add(w.boss.skill)
    }
  }
  return { w, inputs, seen }
}
