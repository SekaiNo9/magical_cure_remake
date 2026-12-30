import { movePlayer } from './crystals.js'
import { bindVines } from './vines.js'
import {
  skills,
  dashDuration,
  dashDistance,
  noteLimit,
  noteDelay,
  shotPeriod,
  attack,
  notePeriod,
  center,
  pets,
  confine,
  tick,
  heading,
  distance,
  clamp,
} from './rules.js'

export class Player {
  constructor(pet) {
    Object.assign(this, {
      x: center.x - 340,
      y: center.y,
      r: 22,
      dir: 1,
      move: false,
      shoot: 0,
      shotPose: 0,
      shotAngle: 0,
      shotDir: 1,
      cooldown: { J: 0, K: 0, Space: 0 },
      shield: 0,
      buff: 0,
      invuln: 0,
      pet,
      petPulse: 0,
      petEffect: '',
      petTimer: pets[pet].period,
      hp: pet === 'Negi' ? 120 : 100,
      maxHp: pet === 'Negi' ? 120 : 100,
      beam: 0,
      beamTicks: 0,
      lp: 100,
      notes: 0,
      angle: 0,
      dash: 0,
      dashAngle: 0,
      reflect: 0,
      hintTime: 0,
      hint: '',
    })
  }
  availability(key, collapse = false) {
    const spec = skills[key]
    const lack = Math.max(0, spec.lp - this.lp)
    const cooldown = this.cooldown[key]
    const reason =
      key === 'J' && this.shield >= 5
        ? 'Đủ 5 khiên'
        : lack
          ? 'Thiếu ' + lack + ' LP'
          : key === 'Space' && !this.notes
            ? 'Cần 1 nốt'
            : key === 'K' && collapse
              ? 'Chờ vụ nổ qua'
              : key === 'K' && this.dash
                ? 'Đang lướt'
                : key === 'K' && this.beam
                  ? 'Đang dùng Beam'
                  : ''
    const wait = cooldown > 0 ? (Math.ceil(cooldown * 10) / 10).toFixed(1) + 's' : ''
    return { reason, wait, ready: !reason && !wait }
  }
  update(w, dt, input) {
    tick(this.cooldown, dt, ['J', 'K', 'Space'])
    tick(this, dt, [
      'shoot',
      'shotPose',
      'buff',
      'invuln',
      'reflect',
      'petPulse',
      'petTimer',
      'hintTime',
    ])
    if (!this.petTimer) {
      this.petTimer = pets[this.pet].period
      this.petPulse = 1.4
      if (this.pet === 'Negi') {
        const lost = this.maxHp - this.hp
        const gain = Math.min(lost, 5 + Math.floor(lost / 10))
        this.hp += gain
        this.petEffect = gain ? '+' + gain + ' HP' : 'Đầy HP'
        w.fx('heal', this, 50, 'Negi · ' + this.petEffect, 1.1)
      }
      if (this.pet === 'Yukine') {
        this.petEffect = this.shield === 5 ? 'Đủ 5 khiên' : '+1 khiên'
        this.shield = Math.min(5, this.shield + 1)
        w.fx('block', this, 65, 'Yukino · ' + this.petEffect, 1.1)
      }
      if (this.pet === 'Note') {
        this.petEffect = '+20% ATK · 0,3 s'
        this.shoot = Math.max(0, this.shoot - (shotPeriod - notePeriod))
        this.buff = 5
        w.fx('buff', this, 60, 'Note · +20% ATK · 0,3 s', 1.1)
      }
    }
    this.move = !!(input.dx || input.dy)
    if (this.move) this.direction = Math.atan2(input.dy, input.dx)
    if (this.defeated) return
    if (!this.dash && !this.beam && this.move) this.angle = this.direction
    const skill = Object.hasOwn(skills, input.skill) ? input.skill : null
    if (skill) {
      const { reason, wait, ready } = this.availability(skill, w.boss.collapse)
      this.hint = reason || (wait ? 'Đang hồi · ' + wait : '')
      this.hintTime = this.hint ? 1.25 : 0
      if (ready) this.cooldown[skill] = skills[skill].delay
    }
    if (skill === 'Space' && !this.hint) {
      if (this.notes === noteLimit) w.note = noteDelay(this.pet)
      this.notes--
      if (this.beam) this.stopBeam(w)
      if (this.move) this.angle = this.direction
      this.dash = dashDuration
      this.dashAngle = this.angle
      this.invuln = Math.max(this.invuln, 0.26)
      this.shotPose = 0
      this.trail = w.fx('dash', this, dashDistance, '', dashDuration + 0.14, this.angle)
    }
    const grabbed = w.vines.length ? bindVines(w, this.dash) : null
    if (grabbed && !this.move && !this.beam) this.angle = heading(this, grabbed)
    const dashing = !!this.dash
    if (this.dash) {
      movePlayer(
        this,
        this.dashAngle,
        (Math.min(this.dash, dt) * dashDistance) / dashDuration,
        w.level,
      )
      tick(this, dt, ['dash'])
    } else if (this.move) {
      // Strafe during Beam without rotating the syringe or the damage line.
      const channeling = this.beam || (skill === 'K' && !this.hint)
      movePlayer(
        this,
        this.direction,
        dt *
          247 *
          (grabbed ? 0.4 : 1) *
          (channeling ? 0.65 : 1) *
          Math.min(1, Math.hypot(input.dx, input.dy)),
        w.level,
      )
    }
    confine(this)
    if (dashing && w.vines.length) bindVines(w, true)
    if (this.trail) {
      this.trail.dx = this.x - this.trail.x
      this.trail.dy = this.y - this.trail.y
      if (!this.dash) this.trail = null
    }
    if (Math.abs(Math.cos(this.angle)) > 0.01) this.dir = Math.sign(Math.cos(this.angle))
    if (skill === 'J' && !this.hint) {
      this.lp -= skills.J.lp
      this.shield = Math.min(5, this.shield + 3)
      w.fx('block', this, 68, 'Khiên ×' + this.shield)
    }
    if (skill === 'K' && !this.hint) {
      this.lp -= skills.K.lp
      this.shotPose = 0
      this.beam = 1.5
      this.beamTicks = 0
      w.fx('beam', this, 1400, '', 1.5, this.angle)
    }
    if (this.beam) {
      tick(this, dt, ['beam'])
      const due = Math.min(15, Math.floor((1.5 - this.beam + 1e-8) * 10))
      while (this.beamTicks < due && w.boss.hp && !this.defeated) {
        this.beamTicks++
        for (const e of w.vines.length ? w.enemies.concat(w.vines) : w.enemies) {
          if (!w.boss.hp || this.defeated) break
          const a = heading(this, e) - this.angle,
            d = distance(this, e)
          if (d <= 1400 + e.r && d * Math.cos(a) >= -e.r && Math.abs(d * Math.sin(a)) < 40 + e.r)
            w.damage(e, attack * 0.3)
        }
      }
      if (!w.boss.hp || this.defeated) return
      if (!this.beam) this.stopBeam(w)
    }
    if (
      !this.beam &&
      !w.boss.awakening &&
      !w.boss.collapse &&
      !this.shoot &&
      !this.dash &&
      this.lp > 1
    ) {
      this.shotPose = 0.18
      this.shotAngle = this.angle
      this.shotDir = this.dir
      this.lp--
      this.shoot = this.buff ? notePeriod : shotPeriod
      w.shots.push({
        x: this.x,
        y: this.y,
        r: 8,
        angle: this.angle,
        dir: this.dir,
        // Stay able to break a tether even after walking past normal range.
        range: grabbed && !this.move ? Math.max(900, distance(this, grabbed) + 30) : 900,
        travel: 0,
        power: this.buff ? 1.2 : 1,
      })
      w.sound('shot')
    }
  }
  stopBeam(w) {
    this.beam = 0
    w.effects = w.effects.filter((e) => e.kind !== 'beam')
    w.sound('beamStop')
  }
  heal(w, n) {
    const before = this.hp
    this.hp = clamp(before + n, 0, this.maxHp)
    w.fx('heal', this, 46, '+' + (this.hp - before) + ' HP')
  }
}
