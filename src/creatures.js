import { SIZE } from './rules.js'
import { drawMob } from './pixel-art.js'
import { drawBoss, getBossCanvas } from './boss-art.js'

const petColor = { Negi: '#96ff91', Note: '#e9a1ff', Yukine: '#87eeff' }
const itemColor = { Love: '#ff73bd', CuteBandage: '#ffde83', Song: '#89f8ff' }
const tau = 2 * Math.PI

export function ring(c, x, y, radius, color, width = 2, end = tau) {
  c.beginPath()
  c.arc(x, y, radius, -Math.PI / 2, end - Math.PI / 2)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

export function glow(c, x, y, radius, color, strength = 1) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, color)
  light.addColorStop(1, color + '00')
  c.save()
  c.globalAlpha *= strength
  c.fillStyle = light
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  c.restore()
}

export function star(c, x, y, size, color) {
  const unit = Math.max(1, Math.round(size / 4))
  x = Math.round(x) - unit / 2
  y = Math.round(y) - unit / 2
  c.fillStyle = color
  c.fillRect(x - size, y, 2 * size + unit, unit)
  c.fillRect(x, y - size, unit, 2 * size + unit)
  c.fillRect(x - unit, y - unit, 3 * unit, 3 * unit)
}

function shadow(c, x, y, radius) {
  c.fillStyle = '#0a06296f'
  c.beginPath()
  c.ellipse(x, y, radius, radius * 0.27, 0, 0, tau)
  c.fill()
}

export class Creatures {
  constructor(ctx, images) {
    this.ctx = ctx
    this.images = images
    this.mobs = new Map()
    this.bossFrames = new Map()
    this.frame = this.bossFrame.bind(this)
  }

  sprite(name, x, y) {
    const image = this.images[name]
    this.ctx.drawImage(image, Math.round(x - image.width / 2), Math.round(y - image.height / 2))
  }

  // The crowd shares a small set of poses. Walking and hovering stay
  // independent of the simulation and rendering a new enemy allocates no atlas.
  mob(level, dir, t, elite = false, facing = 'right', attacking = false) {
    const view = facing === 'up' ? 'up' : facing === 'down' ? 'down' : 'right'
    const frameIdx = Math.floor(Math.max(0, t) * 6) % 4
    const viewIdx = view === 'down' ? 0 : view === 'up' ? 1 : 2
    const key = (elite ? 1000 : 0) + (attacking ? 500 : 0) + level * 40 + viewIdx * 8 + frameIdx
    if (!this.mobs.has(key)) {
      const image = document.createElement('canvas')
      image.width = image.height = elite ? 84 : 68
      const c = image.getContext('2d')
      c.translate(image.width / 2, image.height / 2)
      drawMob(c, level, 1, frameIdx / 6, elite, view, attacking)
      this.mobs.set(key, image)
    }
    const atlas = this.mobs.get(key)
    const half = atlas.width / 2
    const flip = view === 'right' && (facing === 'left' || dir === -1)
    this.ctx.scale(flip ? -1 : 1, 1)
    this.ctx.drawImage(atlas, -half, -half)
  }

  bossFrame(name) {
    if (!this.bossFrames.has(name)) {
      this.bossFrames.set(name, getBossCanvas(name))
    }
    return this.bossFrames.get(name)
  }

  boss(enemy, level, t) {
    drawBoss(this.ctx, enemy, level, t, this.frame)
  }

  slowed(enemy, t) {
    const c = this.ctx
    const { r, x, y, chill } = enemy
    if (chill) {
      for (let i = 0; i < 5; i++) {
        const a = t * 0.6 + (i * tau) / 5
        const px = Math.round(x + Math.cos(a) * (r + 7))
        const py = Math.round(y + Math.sin(a) * (r + 7))
        star(c, px, py, 5, '#72dff8')
        c.fillStyle = '#f8ffff'
        c.fillRect(px - 1, py - 1, 3, 3)
      }
    }
  }

  enemy(enemy, level, t, phase, bossDying = 0) {
    const c = this.ctx
    const { x, y, r, boss, elite, dir, hp, maxHp, sleep, flash } = enemy
    if ((boss && hp <= 0 && !enemy.collapse && !bossDying) || (sleep && !(boss && bossDying > 0)))
      return
    c.save()
    shadow(c, x, y + (boss ? 78 : elite ? 31 : 25), r)
    if (elite && !boss) {
      // Subtle pulsing elite ring aura (brighter crimson-gold when Overloaded!)
      const auraCol = enemy.overloaded
        ? '#ff4d6d'
        : ['#ffe066', '#ff70a6', '#ff944d'][level]
      const pulse = t ? Math.sin(t * (enemy.overloaded ? 14 : 6)) * (enemy.overloaded ? 4 : 2) : 0
      ring(c, x, y + 6, r + 4 + pulse, auraCol + (enemy.overloaded ? 'ee' : 'aa'), enemy.overloaded ? 3 : 2)
    }
    c.save()
    const shakeX =
      boss && bossDying > 0 && t ? Math.round(Math.sin(t * 58) * (4 + (1.8 - bossDying) * 4)) : 0
    const shakeY = boss && bossDying > 0 && t ? Math.round(Math.cos(t * 47) * 3) : 0
    c.translate(Math.round(x) + shakeX, Math.round(y) + shakeY)
    if (boss && bossDying > 0) {
      c.globalAlpha = Math.max(0, Math.min(1, bossDying / 0.65))
    }
    if (boss) this.boss(enemy, level, t)
    else {
      const clock = t ? t + phase * 0.37 : 0
      this.mob(
        level,
        dir,
        clock,
        elite,
        enemy.facing || (dir < 0 ? 'left' : 'right'),
        enemy.attacking > 0 || !!enemy.rush,
      )
    }
    c.restore()
    if (enemy.chill) this.slowed(enemy, t)
    if (flash > 0 && t) {
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + t
        star(c, x + r * Math.cos(a), y + r * Math.sin(a), 5, '#fff')
      }
    }
    if (!boss && hp < maxHp) {
      const bw = elite ? 52 : 40
      const by = elite ? y - 48 : y - 40
      c.fillStyle = '#1a1530'
      c.fillRect(x - bw / 2, by, bw, 7)
      c.fillStyle = elite ? '#ffd24c' : '#ff8696'
      c.fillRect(x - bw / 2 + 2, by + 2, Math.max(0, ((bw - 4) * hp) / maxHp), 3)
    }
    c.restore()
  }

  pickup({ x, y, kind }, t) {
    const c = this.ctx
    const color = itemColor[kind]
    shadow(c, x, y + 16, 12)
    y += t ? Math.sin(t * 4 + x) * 3 : 0
    glow(c, x, y, 22, color, 0.42)
    this.sprite(kind, x, y)
    star(c, x + 12, y - 13, 4, color)
  }

  companion(player, time, t) {
    const { x, y, dir, pet, petPulse } = player
    const c = this.ctx
    const targetX = x < 84 ? x + 64 : x > SIZE - 84 ? x - 64 : x - dir * 64
    const targetY = y > SIZE - 40 ? y - 19 : y + 19
    if (this.player !== player) {
      this.player = player
      this.lastTime = time
      this.x = targetX
      this.y = targetY
    }
    const amount = 1 - Math.exp(-11 * Math.max(0, time - this.lastTime))
    this.lastTime = time
    this.x += (targetX - this.x) * amount
    this.y += (targetY - this.y) * amount
    const px = this.x
    const py = this.y + Math.sin(5 * t) * 4
    shadow(c, px, this.y + 18, 14)
    // Continuous gentle snow trail & sparkling frost crystals around floating plushie Yukino
    if (pet === 'Yukine') {
      const flakes = petPulse > 0 ? 12 : 7
      for (let i = 0; i < flakes; i++) {
        const life = ((t || 0.5) * 0.72 + i / flakes) % 1
        const sx = Math.round(px + Math.sin(i * 4.1 + (t || 0) * 2.2) * (16 + life * 16))
        const sy = Math.round(py - 20 + life * 44)
        c.save()
        c.globalAlpha = Math.sin(life * Math.PI) * 0.92
        if (i % 3 === 0) {
          star(c, sx, sy, 3, '#d7f9ff')
        } else {
          c.fillStyle = i % 2 ? '#ffffff' : '#9ee8ff'
          c.fillRect(sx - 1, sy - 1, 3, 3)
        }
        c.restore()
      }
    }
    if (petPulse > 0) {
      const life = 1 - petPulse / 1.4
      const color = petColor[pet]
      ring(c, px, py, t ? 16 + life * 14 : 23, '#2f244a', 5)
      ring(c, px, py, t ? 16 + life * 14 : 23, color, 3)
      for (let i = 0; i < 3; i++) {
        const p = t ? (life * 1.7 + i / 3) % 1 : i / 3
        star(c, px + (x - px) * p, py + (y - py) * p - 28 * Math.sin(p * Math.PI), 5, color)
      }
      if (pet !== 'Yukine') this.sprite(pet === 'Negi' ? 'Healing' : 'Bulk_up', x, y - 25)
    }
    this.sprite(pet + '_Follow', px, py)
  }

  protection({ x, y, buff, shield, invuln }, t) {
    const c = this.ctx
    if (invuln > 0) ring(c, x, y, 34, '#fff5eea6', 2.5)
    if (buff > 0) {
      for (let i = 0; i < 7; i++) {
        const angle = (tau * i) / 7 + t
        const life = (i / 7 + t) % 1
        star(c, x + Math.cos(angle) * 38, y + 35 - life * 74, 4, '#ffda7b')
      }
    }
    if (!shield) return
    this.sprite('Barrier', x, y)
    for (let i = 0; i < shield; i++) {
      const a = t * 1.5 + (i * tau) / shield
      star(c, x + 35 * Math.cos(a), y + 35 * Math.sin(a), 5, '#fff')
    }
  }
}
