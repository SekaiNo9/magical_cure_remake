import { dashDuration } from './rules.js'

const FRAME_KEYS = [
  'avatar-128',
  'avatar',
  'down-idle',
  'down-blink',
  'down-walk-1',
  'down-walk-2',
  'down-shoot',
  'up-idle',
  'up-walk-1',
  'up-walk-2',
  'up-shoot',
  'side-idle',
  'side-blink',
  'side-walk-1',
  'side-walk-2',
  'side-shoot',
  'dash-1',
  'dash-2',
  'dash-3',
  'beam',
  'defeated',
]

const images = {}
export const heroScale = 1

// Measured syringe nozzle coordinates inside 96x96 frames (pivot at 48, 54).
const tips = {
  side: [79, 46],
  down: [83, 55],
  up: [83, 36],
  beam: [82, 54],
}

export async function prepareMiku(pack) {
  await Promise.all(
    FRAME_KEYS.map(async (key) => {
      images[key] = await pack.getImage(key)
    }),
  )
}

function facing(angle) {
  const dx = Math.cos(angle)
  const dy = Math.sin(angle)
  return { flip: dx < -0.01, view: Math.abs(dx) < 0.38 ? (dy < 0 ? 'up' : 'down') : 'side' }
}

export function muzzle(angle, beam = false) {
  const { view, flip } = facing(angle)
  const [x, y] = beam ? tips.beam : tips[view]
  return { x: (x - 48) * (flip ? -1 : 1), y: y - 54 }
}

export function getMikuImage(key) {
  return images[key] || null
}

export function drawMiku(c, p, t = 0) {
  if (p.portrait) {
    const img = images['avatar-128'] || images['avatar']
    if (img) c.drawImage(img, -24, -36, 48, 48)
    return
  }
  if (p.defeated) {
    if (images.defeated) c.drawImage(images.defeated, -48, -54, 96, 96)
    return
  }

  const beam = p.beam > 0
  const firing = p.shotPose > 0 && !beam && !p.dash
  const angle = firing ? (p.shotAngle ?? p.angle) : p.angle
  const { view, flip } = facing(angle ?? Math.PI / 2)
  const blink = !beam && !firing && !p.dash && view !== 'up' && t % 3.7 > 3.55

  c.save()
  c.imageSmoothingEnabled = false
  c.scale(flip ? -1 : 1, 1)

  if (p.dash) {
    const u = 1 - p.dash / dashDuration
    // Keep the two-handed syringe grip through push-off, mid-air glide, and landing.
    const frameKey = u < 0.16 ? 'side-walk-1' : u > 0.84 ? 'side-walk-2' : 'dash-2'
    const arc = u < 0.16 || u > 0.84 ? 0 : -Math.round(5 * Math.sin(Math.PI * u))
    const img = images[frameKey] || images['side-idle']
    if (img) c.drawImage(img, -48, -54 + arc, 96, 96)
    c.restore()
    return
  }

  let key
  let lift = 0
  if (beam) {
    key = 'beam'
  } else if (firing) {
    key = view + '-shoot'
  } else if (p.move) {
    const gait = Math.floor(t * 10) % 4
    const phase = [1, 0, 2, 0][gait]
    key = phase ? `${view}-walk-${phase}` : `${view}-idle`
    lift = phase ? -1 : 0
  } else {
    key = blink && images[view + '-blink'] ? view + '-blink' : view + '-idle'
    lift = Math.sin(t * 2.8) > 0.55 ? 1 : 0
  }

  const img = images[key] || images['down-idle']
  if (img) c.drawImage(img, -48, -54 + lift, 96, 96)

  // Subtle glowing energy bead at the needle tip while channeling Beam
  if (beam) {
    const [tx, ty] = tips.beam
    const pulse = 3 + Math.sin(t * 26) * 1.5
    c.fillStyle = '#ff92c8'
    c.beginPath()
    c.arc(tx - 48, ty - 54, pulse + 2, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.arc(tx - 48, ty - 54, Math.max(1.5, pulse - 1), 0, Math.PI * 2)
    c.fill()
  }

  c.restore()
}
