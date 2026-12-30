import { Creatures, glow, ring, star } from './creatures.js'
import { drawImpact } from './combat-fx.js'
import { Terrain } from './terrain.js'
import { cameraFor } from './rules.js'

import { dangerZone, dangerTimer, crackedPlanet, fragments, dashTrail } from './space-fx.js'
import { drawVine } from './vine-art.js'
import { muzzle } from './miku.js'

const tau = Math.PI * 2
const H = 675

function polygon(c, color, ...points) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}

function warning(c, { x, y, r, kind, left, duration, angle, meteor, shards }, t) {
  const progress = 1 - left / duration
  c.save()
  c.translate(x, y)
  if (kind === 'shard') {
    c.rotate(angle)
    glow(c, 0, 0, r * 2.6, '#ff4b89')
    polygon(c, '#ff65a595', -3 * r, 0, -5, -5, -5, 5)
    polygon(c, '#310f39', 13, 0, -4, 10, -10, 0, -4, -10)
    polygon(c, '#ff7797', 10, 0, -3, 7, -7, 0, -3, -7)
    polygon(c, '#fff8c9', 10, 0, -7, 0, -3, -7)
    star(c, -1, 0, 3, '#fff')
  } else if (kind === 'thorn') {
    c.rotate(angle)
    polygon(c, '#402034', -r, -r, 1.7 * r, 0, -r, r)
    polygon(c, '#f8899c', -0.8 * r, -0.5 * r, 1.3 * r, 0, -0.8 * r, 0.5 * r)
    polygon(c, '#fff5a0', -0.7 * r, -0.35 * r, r, 0, -0.7 * r, 0)
  } else if (kind === 'solarbeam') {
    c.rotate(angle)
    glow(c, 0, 0, r * 2.8, '#ffda59')
    polygon(c, '#ff68a6cc', -r * 3.8, -5, r * 1.4, -4, r * 2.1, 0, r * 1.4, 4, -r * 3.8, 5)
    polygon(c, '#ffe76b', -r * 3.0, -3, r * 1.2, -3, r * 1.8, 0, r * 1.2, 3, -r * 3.0, 3)
    polygon(c, '#ffffff', -r * 1.6, -1.5, r * 1.1, -1.5, r * 1.5, 0, r * 1.1, 1.5, -r * 1.6, 1.5)
    star(c, r * 0.4, 0, 4, '#fffbe0')
  } else if (kind === 'spark') {
    c.rotate(angle)
    glow(c, 0, 0, r * 2.4, '#ff632a')
    polygon(c, '#ff573a', -r * 2.8, 0, 0, -r, r, 0, 0, r)
    ring(c, 0, 0, r * 0.83, '#fff7c9', 3)
    star(c, 0, 0, 4, '#ffe98a')
  } else if (kind === 'pull') {
    glow(c, 0, 0, 320, '#100626')
    for (let i = 0; i < 32; i++) {
      const life = (i * 0.37 + t * 0.82) % 1
      c.rotate(tau / 32)
      c.fillStyle = '#e0a0ff'
      c.globalAlpha = Math.sin(life * Math.PI) * 0.7
      c.fillRect(48 + (1 - life) * 480, 0, life * 68, 2)
    }
  } else {
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.fillStyle = '#ff183739'
    c.fill()
    ring(c, 0, 0, r, '#6d1636', 6)
    ring(c, 0, 0, r, '#ff545f', 3)
    ring(c, 0, 0, r, '#ffef99', 4, tau * progress)
    ring(c, 0, 0, r * progress, '#ffb19b9c', 2)
    if (kind === 'planet') {
      if (shards) {
        // The five spokes mark the exact launch directions, including when
        // motion is reduced. Leave gaps between them for safe exits.
        c.save()
        c.rotate(-Math.PI / 2)
        for (let i = 0; i < 5; i++) {
          c.fillStyle = '#ffd6a8'
          for (let d = 26; d < r + 36; d += 14) c.fillRect(d, -1, 8, 2)
          polygon(c, '#440f2e', r + 56, 0, r + 35, -10, r + 35, 10)
          polygon(c, '#fff2a0', r + 51, 0, r + 37, -7, r + 37, 7)
          c.rotate(tau / 5)
        }
        c.restore()
      }
      crackedPlanet(c, progress)
    } else if (kind === 'root') {
      for (let i = -1; i <= 1; i++) {
        const u = i * r * 0.4
        const h = -r * (0.28 + 0.35 * progress - 0.14 * Math.abs(i))
        polygon(c, '#461939', u - 11, 12, u + 4, h, u + 11, 12)
        polygon(c, '#f680a3', u - 6, 9, u + 3, h + 6, u + 4, 9)
      }
    } else if (kind === 'bolt') {
      polygon(c, '#fffcad', 4, -19, -13, 4, -2, 4, -5, 18, 13, -5, 2, -5)
    } else if (kind === 'seed') {
      const height = t ? (1 - progress * progress) * 240 : 0
      c.fillStyle = '#51133563'
      c.fillRect(-8, -4, 16, 8)
      glow(c, 0, -height, 26, '#ffeb63')
      polygon(c, '#fff7a9', 0, -height - 20, 10, -height, 0, 10 - height, -10, -height)
      polygon(c, '#70dc57', 0, -height - 14, 7, -height, 0, 6 - height, -7, -height)
      c.fillStyle = '#8cd151'
      c.fillRect(-4, -height - 28, 8, 10)
    } else if (kind === 'blast' && meteor) {
      // Flaming pixel meteor streaking diagonally into the target impact ring!
      const rem = 1 - progress
      const mx = rem * 185
      const my = -rem * 320
      // Ground heat shadow growing as meteor nears impact
      c.fillStyle = `rgba(255, 110, 40, ${0.22 + progress * 0.35})`
      c.beginPath()
      c.arc(0, 0, r * (0.28 + progress * 0.72), 0, tau)
      c.fill()
      // 3-layer blazing comet tail
      for (let i = 0; i < 9; i++) {
        const frac = i / 9
        const tx = mx + frac * 62
        const ty = my - frac * 108
        const sz = Math.round((1 - frac) * 20) + 4
        c.fillStyle = i < 3 ? '#fff5a3' : i < 6 ? '#ff8b2c' : '#d93829'
        c.fillRect(Math.round(tx - sz / 2), Math.round(ty - sz / 2), sz, sz)
      }
      // Crisp fiery pixel meteor boulder
      c.fillStyle = '#1a1530'
      c.fillRect(Math.round(mx - 15), Math.round(my - 15), 30, 30)
      c.fillStyle = '#d93829'
      c.fillRect(Math.round(mx - 12), Math.round(my - 12), 24, 24)
      c.fillStyle = '#ff9d2e'
      c.fillRect(Math.round(mx - 9), Math.round(my - 9), 18, 18)
      c.fillStyle = '#fff8bf'
      c.fillRect(Math.round(mx - 6), Math.round(my - 6), 10, 10)
    } else {
      c.fillStyle = '#ffefae'
      c.fillRect(-3, -17, 6, 20)
      c.fillRect(-3, 8, 6, 6)
    }
  }
  c.restore()
}

// Curved release from the diagonal needle, then a round bead of serum.
function drawSerum(c, s, reduced) {
  const tip = muzzle(s.angle)
  const dx = Math.cos(s.angle),
    dy = Math.sin(s.angle)
  const point = (d) => {
    const blend = Math.max(0, 1 - d / 115) ** 2
    return [s.x + dx * (d - s.travel) + tip.x * blend, s.y + dy * (d - s.travel) + tip.y * blend]
  }
  c.save()
  if (!reduced)
    for (let i = 3; i > 0; i--) {
      const [x, y] = point(Math.max(0, s.travel - i * 8))
      c.fillStyle = ['', '#ff8ebccc', '#ffc1da99', '#ffdcee66'][i]
      c.beginPath()
      c.arc(x, y, 6 - i * 1.4, 0, tau)
      c.fill()
    }
  const [x, y] = point(s.travel)
  c.translate(x, y)
  glow(c, 0, 0, 17, '#ff6599', 0.5)
  c.beginPath()
  c.arc(0, 0, 7, 0, tau)
  c.fillStyle = '#ff70a5'
  c.fill()
  c.strokeStyle = '#fff5f6'
  c.lineWidth = 1.5
  c.stroke()
  c.fillStyle = '#fff'
  c.fillRect(-4, -4, 4, 3)
  c.restore()
}

function beam(c, r, age, angle, reduced) {
  const tip = muzzle(angle, true)
  c.rotate(angle)
  const x0 = tip.x * Math.cos(angle) + tip.y * Math.sin(angle)
  const y0 = tip.y * Math.cos(angle) - tip.x * Math.sin(angle)
  const height = 40
  const color = c.createLinearGradient(0, -height, 0, height)
  color.addColorStop(0, '#fa389a8a')
  color.addColorStop(0.12, '#ff85cc')
  color.addColorStop(0.45, '#fffaf4')
  color.addColorStop(0.55, '#fffaf4')
  color.addColorStop(0.88, '#ff85cc')
  color.addColorStop(1, '#fa389a8a')
  // Join the needle to the same centre line and width used by the hit test.
  polygon(c, color, x0, y0 - 8, 72, -height, r, -height, r, height, 72, height, x0, y0 + 8)
  glow(c, x0, y0, 38, '#ffe0f8')
  ring(c, x0, y0, 12 + (reduced ? 0 : Math.sin(age * 32) * 2), '#fff', 3)
  for (let i = 0; i < 24; i++) {
    const x = (i * 143 + (reduced ? 0 : age * 1100)) % r
    if (x < 72) continue
    star(c, x, (i % 2 ? 1 : -1) * (height + 2 + (i % 14)), 4 + (i % 6), '#fff')
  }
}

const colors = {
  hit: '#fff3ae',
  burst: '#ffbf63',
  fireburst: '#ff9638',
  scorch: '#ff6a2b',
  burn: '#ff8a3d',
  damage: '#ff8c9f',
  block: '#99fbff',
  wave: '#bffcff',
  heal: '#96ff9d',
  buff: '#ffc3ff',
}

function effect(c, fx, reduced, cam) {
  const { x, y, r, kind, left, duration, angle, text } = fx
  const age = Math.min(1, Math.max(0, 1 - left / duration))
  const color = colors[kind]
  c.save()
  c.translate(x, y)
  c.globalAlpha = Math.min(1, (1 - age) * 3)
  if (kind === 'beam') {
    beam(c, r, age, angle, reduced)
  } else if (kind === 'planet' || kind === 'supernova') {
    fragments(c, r, age, reduced, kind === 'supernova')
  } else if (kind === 'dash') {
    dashTrail(c, fx, age, reduced)
  } else {
    drawImpact(c, fx, reduced)
  }
  c.restore()
  if (!text) return
  c.save()
  c.globalAlpha = Math.min(1, (1 - age) * 3)
  c.font = '800 21px "Segoe UI", sans-serif'
  c.textAlign = 'center'
  c.lineJoin = 'round'
  c.lineWidth = 5
  c.strokeStyle = '#211336'
  c.fillStyle = color
  const half = c.measureText(text).width / 2 + 6
  if (x < cam.x - 50 || x > cam.x + cam.width + 50 || y < cam.y + 25 || y > cam.y + H) {
    c.restore()
    return
  }
  const tx = Math.max(cam.x + half, Math.min(cam.x + cam.width - half, x))
  const ty = y - cam.y < 171 ? y + 63 : y - 39 - (reduced ? 12 : age * 32)
  c.strokeText(text, tx, ty)
  c.fillText(text, tx, ty)
  c.restore()
}

function moving(hazard) {
  return (
    hazard.kind === 'spark' ||
    hazard.kind === 'thorn' ||
    hazard.kind === 'shard' ||
    hazard.kind === 'solarbeam'
  )
}

export class Arena {
  constructor(ctx, images, drawHero, reduced) {
    this.ctx = ctx
    this.images = images
    this.drawHero = drawHero
    this.reduced = reduced
    this.terrain = new Terrain()
    this.creatures = new Creatures(ctx, images)
  }

  draw(world) {
    const {
      level,
      player,
      shots,
      enemies,
      hazards,
      drops,
      effects,
      time,
      boss,
      bossDying,
      playerDying,
      shake,
    } = world
    const c = this.ctx
    const t = this.reduced ? 0 : time
    const width = c.canvas.width
    const cam = { ...cameraFor(player, width), width }
    const visible = (v, margin) =>
      v.x >= cam.x - margin &&
      v.x <= cam.x + width + margin &&
      v.y >= cam.y + 73 - margin &&
      v.y <= cam.y + 614 + margin

    c.save()
    c.imageSmoothingEnabled = false
    c.fillStyle = '#111431'
    c.fillRect(0, 0, width, H)
    c.beginPath()
    c.rect(0, 73, width, 541)
    c.clip()
    const jx = !this.reduced && shake > 0 ? Math.round(Math.sin(time * 62) * shake * 10) : 0
    const jy = !this.reduced && shake > 0 ? Math.round(Math.cos(time * 53) * shake * 8) : 0
    c.translate(-cam.x + jx, -cam.y + jy)
    const map = [boss.sleep ? 'PyCave0' : 'PyCave1', 'Grass', 'Space'][level]
    this.terrain.draw(c, level, this.images[map], cam, t)
    // Keep targets and danger markers visible through the full channel.
    for (const fx of effects)
      if (fx.kind === 'beam') {
        fx.x = player.x
        fx.y = player.y
        effect(c, fx, this.reduced, cam)
      }
    // Lingering scorch craters lie flat beneath characters
    for (const fx of effects)
      if (fx.kind === 'scorch' && visible(fx, fx.r + 30)) effect(c, fx, this.reduced, cam)
    for (const item of drops) if (visible(item, 32)) this.creatures.pickup(item, t)
    for (const h of hazards) if (!moving(h) && visible(h, h.r + 240)) warning(c, h, t)
    for (const enemy of enemies) if (enemy.rush || enemy.collapse) dangerZone(c, enemy, t)
    // Spotlight pillar when boss is awakening
    if (boss.awakening > 0) {
      const p = 1 - boss.awakening / 1.5
      c.save()
      c.fillStyle = `rgba(10, 8, 28, ${0.46 * (1 - p * 0.45)})`
      c.fillRect(cam.x - 20, cam.y + 53, width + 40, 581)
      const grad = c.createLinearGradient(boss.x, cam.y + 73, boss.x, boss.y + 80)
      grad.addColorStop(0, ['#7be8ff44', '#bdff7044', '#ff9d2e55'][level])
      grad.addColorStop(1, ['#7be8ffaa', '#bdff70aa', '#ff9d2eaa'][level])
      c.fillStyle = grad
      const pw = Math.round(140 * Math.sin(p * Math.PI))
      c.fillRect(Math.round(boss.x - pw / 2), cam.y + 73, pw, Math.max(0, boss.y - cam.y + 10))
      c.restore()
    }
    for (const [index, enemy] of enemies.entries()) {
      if (enemy.boss && enemy.sleep && !bossDying) continue
      if (visible(enemy, enemy.boss ? 140 : 54))
        this.creatures.enemy(enemy, level, t, index, enemy.boss ? bossDying : 0)
    }
    for (const v of world.vines) drawVine(c, v, player, t)
    this.creatures.companion(player, time, t)
    for (const shot of shots) {
      if (!visible(shot, 42)) continue
      drawSerum(c, shot, this.reduced)
    }
    for (const fx of effects) if (fx.kind === 'dash') effect(c, fx, this.reduced, cam)
    this.drawHero(c, player, t)
    const root = world.vines.find((v) => v.grabbing)
    if (root && !player.defeated) drawVine(c, root, player, t, true)
    this.creatures.protection(player, t)
    for (const fx of effects)
      if (fx.kind !== 'beam' && fx.kind !== 'dash' && fx.kind !== 'scorch')
        effect(c, fx, this.reduced, cam)
    for (const h of hazards) if (moving(h) && visible(h, 48)) warning(c, h, t)
    let previous
    for (const enemy of enemies)
      if (enemy.rush?.left || enemy.collapse) previous = dangerTimer(c, enemy, cam, previous)
    // Dramatic white-cyan flash fading out as boss dissolves
    if (!this.reduced && bossDying > 0 && bossDying < 0.45) {
      c.fillStyle = `rgba(235, 252, 255, ${(1 - bossDying / 0.45) * 0.38})`
      c.fillRect(cam.x - 20, cam.y + 53, width + 40, 581)
    }
    // Somber closing vignette around defeated Miku
    if (playerDying > 0 || player.defeated) {
      const p = 1 - playerDying / 1.6
      const vx = player.x
      const vy = player.y
      const vig = c.createRadialGradient(vx, vy, 45, vx, vy, 380 - p * 160)
      vig.addColorStop(0, 'rgba(20, 12, 36, 0)')
      vig.addColorStop(1, `rgba(18, 10, 32, ${0.4 + p * 0.48})`)
      c.fillStyle = vig
      c.fillRect(cam.x - 20, cam.y + 53, width + 40, 581)
    }
    c.restore()
    return cam
  }
}
