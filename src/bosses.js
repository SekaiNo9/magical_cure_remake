import { center, distance, heading, move, confine, tick } from './rules.js'

import { clearCrystal } from './crystals.js'
import { advanceRush, startRush } from './rush.js'

export class Enemy {
  constructor(x, y, hp, r = 23) {
    Object.assign(this, {
      x,
      y,
      hp,
      maxHp: hp,
      r,
      dir: -1,
      facing: 'right',
      lookAngle: Math.PI,
      attacking: 0,
      flash: 0,
      skill: 0,
      rush: null,
      recovery: 0,
      recovering: 0,
      sleep: false,
      boss: false,
      chill: 0,
    })
  }
  get pace() {
    return this.chill ? 0.8 : 1
  }
  update(w, dt) {
    if (this.awakening > 0) {
      this.awakening = Math.max(0, this.awakening - dt)
      return
    }
    this.flash = Math.max(0, this.flash - dt)
    this.attacking = Math.max(0, this.attacking - dt)
    const ang = heading(this, w.player)
    this.lookAngle = ang
    const ax = Math.cos(ang),
      ay = Math.sin(ang)
    this.facing =
      Math.abs(ay) > Math.abs(ax) * 1.15 ? (ay > 0 ? 'down' : 'up') : ax < 0 ? 'left' : 'right'
    this.dir = ax < 0 ? -1 : 1
    if (this.sleep) return
    if (this.recovering > 0) {
      tick(this, dt, ['recovering'])
      const target = Math.round(this.maxHp * 0.3)
      const progress = 1 - this.recovering / 2.0
      this.hp = Math.min(target, Math.max(1, Math.round(1 + (target - 1) * progress)))
      if (this.recovering === 0) this.hp = target
      return
    }
    tick(this, dt, ['chill'])
    if (this.rush) {
      advanceRush(this, w, dt)
      return
    }
    if (this.recovery) {
      tick(this, dt, ['recovery'])
      return
    }
    this.act(w, dt)
    confine(this)
    if (w.level === 0) clearCrystal(this, this.r, true)
    if (!this.rush && distance(this, w.player) < this.r + w.player.r) {
      this.attacking = 0.36
      w.hurt(this.boss ? w.bossPower : this.elite ? Math.ceil(w.rule.atk * 1.5) : w.rule.atk)
    }
  }
  act(w, dt) {
    move(this, heading(this, w.player), w.rule.speed * dt * this.pace)
  }
}

// Sporadic aberrant mini-bosses with Overload (< 40% HP).
export class EliteEnemy extends Enemy {
  constructor(x, y, hp, level) {
    super(x, y, Math.round(hp * 2.2), 28)
    Object.assign(this, { elite: true, level, cool: 1.6, overloaded: false })
  }
  act(w, dt) {
    const p = w.player
    if (!this.overloaded && this.hp > 0 && this.hp < this.maxHp * 0.4) {
      this.overloaded = true
      w.fx('burst', this, 48, '⚡ Quá tải!', 0.7)
    }
    const cdMul = this.overloaded ? 0.75 : 1
    tick(this, dt, ['cool'])
    if (!this.cool) {
      this.attacking = 0.42
      if (this.level === 0) {
        // VoltWisp: wider telegraphed lightning zap
        this.cool = 4.0 * cdMul
        w.warn('bolt', { x: p.x, y: p.y }, 74, 0.85, Math.round(w.rule.atk * 2.4))
      } else if (this.level === 1) {
        // BrambleBloom: eight radial thorns
        this.cool = 4.2 * cdMul
        w.radial(this, 8, 185, Math.round(w.rule.atk * 1.6), 'thorn')
      } else if (startRush(this, w)) {
        this.cool = 3.4 * cdMul
        return
      } else this.attacking = 0
    }
    const spdMul = 1.24 * (this.overloaded ? 1.25 : 1)
    move(this, heading(this, p), w.rule.speed * spdMul * dt * this.pace)
  }
}

class Boss extends Enemy {
  constructor(hp) {
    super(center.x, center.y, hp, 62)
    Object.assign(this, { boss: true, awakening: 0, sleep: true, cool: 0.8, casting: 0, cycle: 0 })
  }
  cast(skill, seconds, interval) {
    this.skill = skill
    this.castDuration = seconds
    this.casting = seconds
    this.cool = seconds + interval
    this.cycle++
  }
  act(w, dt) {
    tick(this, dt, ['cool', 'casting'])
    if (!this.casting && !this.solarChannel) this.skill = 0
    this.pattern(w, dt)
    // Sun can cross the whole arena.
    const offset = distance(this, center)
    if (w.level !== 2 && offset > 470) move(this, heading(this, center), offset - 470)
  }
}

class Pycachu extends Boss {
  pattern(w, dt) {
    const p = w.player
    const atk = w.rule.power
    const d = distance(this, p)
    if (!this.cool) {
      if (this.hp < this.maxHp / 2 && this.cycle % 2 === 1) {
        this.cast(3, 1, 0.68)
        // Vùng an toàn sát boss. Các vòng sét xa bỏ qua khiên (1.0× ATK).
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6
          w.warn(
            'bolt',
            { x: this.x + 230 * Math.cos(a), y: this.y + 230 * Math.sin(a) },
            67,
            0.92,
            Math.round(atk * 1.0),
            true,
          )
        }
        if (d > 165) {
          w.warn('bolt', p, 95, 0.72, Math.round(atk * 1.0), true)
          const lead = { x: p.x, y: p.y }
          if (p.move) move(lead, p.direction, 188)
          w.warn('bolt', lead, 80, 0.92, Math.round(atk * 1.0), true)
        }
        w.fx('damage', this, 50, 'Sét xuyên khiên!')
      } else if (d < 135) {
        // Phạt người chơi áp sát: vòng tĩnh điện quanh thân Pycachu
        this.cast(2, 0.78, 0.72)
        w.warn('bolt', { x: this.x, y: this.y }, 120, 0.78, Math.round(atk * 0.85))
      } else if (d > 340) {
        // Phạt chạy quá xa: tia sét đón đầu + nhảy áp sát nhanh
        this.cast(1, 0.68, 0.82)
        const lead = { x: p.x, y: p.y }
        if (p.move) move(lead, p.direction, 155)
        w.warn('bolt', lead, 84, 0.72, Math.round(atk * 0.9))
        const spot = { ...center, boss: true }
        move(spot, heading(center, p), Math.min(470, distance(center, p)))
        clearCrystal(spot, this.r)
        w.warn('jump', spot, 104, 0.68, Math.round(atk * 0.95))
      } else if (this.cycle % 3 === 2) {
        this.cast(2, 0.8, 0.7)
        w.radial(this, 16, 255, Math.round(atk * 0.6))
        w.warn('bolt', p, 80, 0.72, Math.round(atk * 0.75))
      } else {
        this.cast(1, 0.68, 0.84)
        const spot = { ...center, boss: true }
        move(spot, heading(center, p), Math.min(470, distance(center, p)))
        clearCrystal(spot, this.r)
        w.warn('jump', spot, 104, 0.68, Math.round(atk * 0.95))
        if (distance(p, spot) > 108) w.warn('bolt', p, 80, 0.76, Math.round(atk * 0.75))
      }
    }
    // Hit & Run spacing: giữ tầm trung ~145–220 px thay vì lao đâm thẳng mặt
    if (!this.casting) {
      const ang = heading(this, p)
      if (d > 220) move(this, ang, dt * 105 * this.pace)
      else if (d < 145) move(this, ang + Math.PI / 2, dt * 85 * this.pace)
      else move(this, ang + Math.PI / 2, dt * 40 * this.pace)
    }
  }
}

class Diona extends Boss {
  constructor(hp) {
    super(hp)
    Object.assign(this, {
      solarUsed: false,
      solarChannel: 0,
      solarDamage: 0,
      solarBarrage: 0,
      solarShot: 0,
      healGained: 0,
    })
  }
  pattern(w, dt) {
    const p = w.player
    const atk = w.rule.power

    // Kỹ năng một lần khi HP < 30%: Hấp thụ mặt trời trong 5s (không tấn công)
    if (!this.solarUsed && this.hp > 0 && this.hp < this.maxHp * 0.3) {
      this.solarUsed = true
      this.solarChannel = 5.0
      this.solarDamage = 0
      this.skill = 4
      this.casting = 0
      this.cool = 0
      w.fx('heal', this, 92, '☀ Hấp thụ mặt trời!', 1.2)
      return
    }
    if (this.solarChannel > 0) {
      this.skill = 4
      if (this.solarDamage >= 100) {
        this.solarChannel = 0
        this.skill = 0
        this.recovery = 0.8
        w.fx('hit', this, 65, 'Ngắt hấp thụ!', 1.0)
        return
      }
      this.solarChannel = Math.max(0, this.solarChannel - dt)
      if (this.solarChannel === 0) {
        this.skill = 0
        this.solarBarrage = 30.0
        this.solarShot = 0
        this.solarCount = 0
        this.cool = 0.5
        w.fx('burst', this, 110, '☀ Diona khai phóng tia mặt trời!', 1.2)
      }
      return
    }

    // Trong 30s khai phóng tia mặt trời: không rải hạt nữa, bắn tia 5 dmg tốc độ 900 px/s mỗi 0.4s
    // Cứ mỗi 5 phát bắn thêm 1 tia đón đầu theo hướng di chuyển của người chơi
    if (this.solarBarrage > 0) {
      this.solarBarrage = Math.max(0, this.solarBarrage - dt)
      this.solarShot = Math.max(0, this.solarShot - dt)
      if (this.solarShot === 0) {
        this.solarShot = 0.4
        this.solarCount = (this.solarCount || 0) + 1
        const directAngle = heading(this, p)
        w.warn('solarbeam', this, 12, 2.2, 5)
        Object.assign(w.hazards.at(-1), { speed: 900, angle: directAngle })
        if (this.solarCount % 5 === 0) {
          let leadAngle
          if (p.move) {
            const travel = distance(this, p) / 900
            const lead = {
              x: p.x + Math.cos(p.direction) * 247 * travel,
              y: p.y + Math.sin(p.direction) * 247 * travel,
            }
            leadAngle = heading(this, lead)
          } else {
            leadAngle = directAngle + ((this.solarCount / 5) % 2 ? 0.22 : -0.22)
          }
          w.warn('solarbeam', this, 12, 2.2, 5)
          Object.assign(w.hazards.at(-1), { speed: 900, angle: leadAngle })
        }
      }
    }

    if (this.skill === 2) {
      if (this.healDamage >= 35) {
        this.casting = 0
        this.skill = 0
        w.fx('hit', this, 45, 'Ngắt hồi máu')
      } else if (this.casting <= 1.2 && this.healGained < 36) {
        const gain = Math.min(dt * 30, 36 - this.healGained)
        this.healGained += gain
        this.hp = Math.min(this.maxHp, this.hp + gain)
      }
    }
    if (this.cool) return
    const rage = this.hp <= this.maxHp / 2
    const barrage = this.solarBarrage > 0
    const mod = this.cycle % 3
    if (mod === 0 && !barrage) {
      this.cast(1, 1.35, 0.22)
      const angle = p.move ? p.direction : heading(this, p)
      for (let i = -1; i <= (rage ? 4 : 2); i++) {
        const spot = { x: p.x, y: p.y }
        move(spot, angle, i * 105)
        w.warn('seed', spot, 75, 0.89 + Math.abs(i) * 0.15, Math.round(atk * 0.75))
      }
      if (rage) w.radial(this, 10, 180, Math.round(atk * 0.4), 'thorn')
    } else if (mod === 1 || (mod === 0 && barrage)) {
      this.cast(3, 1.1, barrage ? 0.55 : 0.28)
      w.radial(this, rage ? 22 : 16, 244, Math.round(atk * 0.5), 'thorn')
      for (const offset of [-1, 1]) {
        const spot = { x: p.x, y: p.y }
        move(spot, heading(this, p) + (offset * Math.PI) / 2, 124)
        w.warn('root', spot, 62, 1.03, Math.round(atk * 0.6))
      }
      if (!barrage) w.warn('seed', p, 65, 0.75, Math.round(atk * 0.75))
    } else {
      this.cast(2, 2.1, barrage ? 0.6 : 0.34)
      this.healDamage = 0
      this.healGained = 0
      w.fx('heal', this, 78, 'Rễ hút máu', 1.35)
      w.warn('root', p, 87, 1, Math.round(atk * 0.65))
      w.radial(this, 8, 160, Math.round(atk * 0.4), 'thorn')
    }
  }
}

class Sun extends Boss {
  constructor(hp) {
    super(hp)
    this.phase = 1
    this.collapse = 0
  }
  pattern(w, dt) {
    const atk = w.bossPower
    if (!this.cool) {
      if (this.cycle % 3 === 1) {
        this.cast(2, 1.65, 0.22)
        w.warn('pull', this, 1100, 1.65, 0)
        w.warn('blast', this, 230, 1.65, Math.round(atk * 0.9), false, false)
      } else if (this.cycle % 3 === 2) {
        this.cast(3, 1.1, 0.45)
        w.radial(this, 18, 225, Math.round(atk * 0.45))
        w.warn('blast', w.player, 105, 0.85, Math.round(atk * 0.65), false, true)
        w.warn('blast', this, 144, 1.1, Math.round(atk * 0.85), false, false)
        for (let i = 0; i < 2; i++) {
          const spot = { x: w.player.x, y: w.player.y }
          const a = i * Math.PI + w.time
          move(spot, a, 175)
          w.warn('blast', spot, 48, 1.15 + i * 0.2, Math.round(atk * 0.4), false, true)
        }
      } else {
        this.cast(1, 0, 0.42)
        startRush(this, w)
      }
    }
    if (!this.casting && !this.rush) move(this, heading(this, w.player), dt * 142 * this.pace)
  }
}

export function makeBoss(rule) {
  return new { Pycachu, Diona, Sun }[rule.boss](rule.bossHp)
}
