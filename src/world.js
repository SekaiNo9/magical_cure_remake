import {
  attack,
  heartLP,
  killBonusEvery,
  killBonusLP,
  supplyDelay,
  noteLimit,
  noteDelay,
  collapseRadius,
  collapseDuration,
  SIZE,
  center,
  levels,
  distance,
  heading,
  move,
  confine,
  clamp,
  tick,
} from './rules.js'
import { clearCrystal, crystalBlocks } from './crystals.js'
import { growVines } from './vines.js'
import { Player } from './player.js'
import { Enemy, EliteEnemy, makeBoss } from './bosses.js'

export class World {
  constructor(level, pet, sound = () => {}, random = Math.random) {
    this.level = level
    this.rule = levels[level]
    this.random = random
    this.sound = sound
    this.player = new Player(pet)
    this.boss = makeBoss(this.rule)
    this.enemies = [this.boss]
    this.effects = []
    this.vines = []
    this.growth = 0
    this.drops = []
    this.hazards = []
    this.shots = []
    this.kills = 0
    this.eliteKills = 0
    this.heartsCollected = 0
    this.notesCollected = 0
    this.damageTaken = 0
    this.score = 0
    this.time = 0
    this.bossIn = this.rule.duration
    this.spawn = 0
    this.eliteSpawn = 22
    this.fieldTimer = 7
    this.supply = 3.6
    this.note = noteDelay(pet)
    this.bandage = 10
    this.bossDying = 0
    this.playerDying = 0
    this.deathBurst = 0
    this.shake = 0
    this.outcomeDelay = 0
    this.result = ''
  }
  get bossPower() {
    return this.rule.power * (this.boss.phase === 2 ? 1.2 : 1)
  }
  wakeBoss() {
    if (!this.boss.sleep || !this.boss.hp || this.result) return
    this.bossIn = 0
    this.boss.sleep = false
    this.boss.awakening = 1.5
    this.fieldTimer = 2.3
    this.player.lp = 100
    this.player.invuln = 1.5
    this.shots = []
    this.player.shoot = this.player.shotPose = 0
    this.shake = 0.65
    this.sound('boss')
    this.sound('bossWake')
    this.fx('burst', this.boss, 106, '', 1.2)
  }
  nearby(radius) {
    const spot = { x: this.player.x, y: this.player.y }
    move(spot, this.random() * Math.PI * 2, radius)
    return spot
  }
  fx(kind, at, r, text = '', duration = 0.5, angle = 0, source = '') {
    const effect = { kind, source, x: at.x, y: at.y, angle, r, text, duration, left: duration }
    this.effects.push(effect)
    this.sound(kind)
    return effect
  }
  warn(kind, at, r, duration, power, pierce = false, meteor = false) {
    this.hazards.push({
      kind,
      x: at.x,
      y: at.y,
      r,
      duration,
      left: duration,
      power,
      pierce,
      meteor,
    })
  }
  radial(at, count, speed, power, kind = 'spark') {
    for (let i = 0; i < count; i++) {
      this.warn(kind, at, 11, 5, power)
      Object.assign(this.hazards.at(-1), { speed, angle: (i * Math.PI * 2) / count + this.time })
    }
  }
  hurt(n, pierce = false) {
    const p = this.player
    if (p.invuln || p.hp <= 0) return
    p.invuln = 0.82
    if (!pierce && p.shield > 0) {
      p.shield--
      this.fx('block', p, 65)
      if (!p.shield) {
        this.fx('wave', p, 140, '', 0.4)
        for (const e of this.enemies) if (distance(p, e) < 140 + e.r) this.damage(e, 35, false)
      }
    } else {
      p.hp = Math.max(0, p.hp - n)
      this.damageTaken += n
      this.shake = Math.max(this.shake, 0.28)
      this.fx('damage', p, 32, '−' + n)
      if (this.level === 2) {
        this.effects.push({
          kind: 'burn',
          source: '',
          x: p.x,
          y: p.y,
          angle: 0,
          r: 28,
          text: '',
          duration: 0.85,
          left: 0.85,
        })
      }
      if (p.hp === 0 && !this.playerDying) {
        this.playerDying = 1.6
        p.defeated = true
        if (p.beam) p.stopBeam(this)
        p.shoot = p.shotPose = 0
        this.shots = []
        this.sound('mikuDie')
      }
    }
  }
  damage(e, amount, boost = true) {
    if (e.sleep || e.hp <= 0 || this.boss.collapse || e.recovering > 0) return
    const takenScale = e.boss ? 0.48 : e.elite ? 0.85 : 1
    const n = Math.round(amount * (boost && this.player.buff ? 1.2 : 1) * takenScale)
    if (this.player.pet === 'Yukine') e.chill = 2
    if (this.level === 1 && e.boss && e.skill === 2) e.healDamage += n
    if (this.level === 1 && e.boss && e.solarChannel > 0) e.solarDamage += n
    e.hp = Math.max(0, e.hp - n)
    e.flash = 0.12
    this.fx('hit', e, 25, String(n), 0.32)
    const defeated = e.hp === 0
    if (e.vine) {
      if (defeated) {
        e.grabbing = false
        this.fx('burst', e, 42)
      }
      return
    }
    if (!e.boss && this.level === 1 && !this.player.reflect && this.random() < 0.14) {
      this.player.reflect = 1.5
      this.hurt(2)
    }
    if (!defeated) return
    e.rush = null
    if (e.boss && e.phase === 1) {
      this.startCollapse()
      return
    }
    if (e.boss) {
      e.sleep = false
      for (const enemy of this.enemies) enemy.rush = null
      this.bossDying = 1.8
      this.deathBurst = 0
      this.hazards = []
      this.shots = []
      this.player.invuln = 2.5
      if (this.player.beam) this.player.stopBeam(this)
      this.shake = 0.8
      this.score += [1500, 2200, 3200][this.level] + this.player.hp * 10
      this.fx('burst', e, 160, '', 1.2)
      this.sound('bossDie')
      return
    }
    this.kills++
    if (this.kills % killBonusEvery === 0 && this.player.lp < 100) {
      const gain = Math.min(killBonusLP, 100 - this.player.lp)
      this.player.lp += gain
      this.fx('buff', this.player, 42, 'Chuỗi ' + this.kills + ' · +' + gain + ' LP', 0.85)
    }
    if (e.elite) {
      this.eliteKills++
      this.score += 250
      const gain = Math.min(15, 100 - this.player.lp)
      this.player.lp += gain
      this.player.cooldown.J = Math.max(0, this.player.cooldown.J - 2)
      this.player.cooldown.K = Math.max(0, this.player.cooldown.K - 2)
      if (this.level !== 2) this.fx('burst', e, 70, '✦ Quá tải · +' + gain + ' LP', 0.85)
      this.drop('Love', e)
    } else {
      this.score += 100
      if (this.level !== 2) this.fx('burst', e, 45)
      this.drop('Love', e)
    }
    if (this.level === 2) this.planetDeath(e)
  }
  planetDeath(e) {
    this.warn('planet', e, e.elite ? 96 : 78, 0.94, e.elite ? 10 : this.rule.atk)
    this.hazards.at(-1).shards = !!e.elite
  }
  startCollapse() {
    const b = this.boss
    b.collapse = collapseDuration
    b.skill = 2
    b.casting = b.castDuration = b.collapse
    b.awakening = 0
    this.shots = []
    this.hazards = []
    for (const enemy of this.enemies) enemy.rush = null
    if (this.player.beam) this.player.stopBeam(this)
    this.shake = 0.4
    this.sound('bossWake')
  }
  collapseStep(dt, input) {
    const b = this.boss,
      p = this.player
    p.update(this, dt, input)
    // A note due during the blast appears on the first safe frame.
    if (p.notes < noteLimit) tick(this, dt, ['note'])
    // Pull every distance to the same core before the last half second.
    // Keep this window clear so a late Dash can escape the blast.
    const pullTime = b.collapse - 0.5
    if (pullTime > 0) {
      const pull = (target) => {
        const d = distance(target, b)
        if (d > 0) move(target, heading(target, b), d * Math.min(1, dt / pullTime))
      }
      if (!p.dash) pull(p)
      for (const e of this.enemies) if (e !== b && e.hp > 0) pull(e)
      for (const item of this.drops) pull(item)
    }
    tick(b, dt, ['collapse'])
    b.casting = b.collapse
    if (b.collapse) return
    const radius = collapseRadius
    this.supply = 4.4
    this.bandage = 8
    this.shake = 0.8
    this.fx('supernova', b, radius, '', 0.78)
    this.sound('fireburst')
    // This is environmental damage. It bypasses enemy armour and grants
    // neither loot nor player kill credit. Resolve before re-enabling Sun.
    // Clear the old attacks before resolving deaths. Keep new planet
    // warnings, including those triggered by the last shield breaking.
    this.hazards = []
    for (const e of this.enemies) {
      if (e === b || e.hp <= 0 || distance(e, b) > radius + e.r) continue
      e.hp = 0
      this.planetDeath(e)
    }
    if (distance(p, b) <= radius + p.r) this.hurt(99)
    this.enemies = this.enemies.filter((e) => e === b || e.hp > 0)
    // Clear dropped items AFTER killed enemies spawn their blast warnings.
    this.drops = []
    b.hp = 1
    b.recovering = 2.0
    b.phase = 2
    b.cycle = b.skill = b.casting = b.flash = 0
    b.cool = 0.35
    b.recovery = 2.0
    this.fieldTimer = 3.5
    this.spawn = 2.4
  }
  drop(kind, at) {
    const item = { kind, x: clamp(at.x, 40, SIZE - 40), y: clamp(at.y, 40, SIZE - 40), age: 0 }
    if (this.level === 0) clearCrystal(item, 14)
    this.drops.push(item)
  }
  spawnItems(dt) {
    const p = this.player
    if (!this.supply) {
      const near = p.lp < 35
      this.supply = supplyDelay(p.lp)
      if (p.lp < 100) {
        const at = { x: p.x, y: p.y }
        move(at, this.random() * Math.PI * 2, near ? 62 : 106)
        this.drop('Love', at)
      }
    }
    if (p.notes >= noteLimit) this.note = noteDelay(p.pet)
    else tick(this, dt, ['note'])
    if (!this.note) {
      this.note = noteDelay(p.pet)
      this.drops = this.drops.filter((item) => item.kind !== 'Song')
      this.drop('Song', this.nearby(110 + this.random() * 145))
    }
    if (!this.bandage) {
      this.bandage = p.hp <= 40 ? 6 : 10
      this.drop('CuteBandage', this.nearby(p.hp <= 40 ? 90 : 162))
    }
    this.drops = this.drops.filter((item) => {
      item.age += dt
      if (item.age > 24 || (item.kind === 'Song' && p.notes >= noteLimit)) return false
      if (
        (item.kind === 'Love' && p.lp === 100) ||
        (item.kind === 'CuteBandage' && p.hp === p.maxHp)
      )
        return true
      const d = distance(item, p)
      if (d > 45) {
        const heart = item.kind === 'Love'
        if (d < (heart ? 165 : 123))
          move(item, heading(item, p), Math.min(d, dt * (heart ? 480 : 395)))
        return true
      }
      if (item.kind === 'Love') {
        const gain = Math.min(heartLP, 100 - p.lp)
        p.lp += gain
        this.heartsCollected++
        this.score += 25
        this.fx('buff', p, 32, '+' + gain + ' LP', 0.5, 0, item.kind)
      } else if (item.kind === 'Song') {
        p.notes++
        if (p.notes === noteLimit) this.note = noteDelay(p.pet)
        this.notesCollected++
        this.score += 50
        this.fx('buff', p, 32, '♫ ' + p.notes + '/5', 0.5, 0, item.kind)
      } else p.heal(this, 20)
      return false
    })
    if (p.notes === noteLimit && this.drops.some((d) => d.kind === 'Song'))
      this.drops = this.drops.filter((d) => d.kind !== 'Song')
  }
  wave() {
    if (!this.spawn && this.enemies.length < 7) {
      this.spawn = 2.55 - this.level * 0.1
      const hasElite = this.enemies.some((e) => e.elite)
      const spawnElite = this.boss.sleep && !hasElite && this.time >= 22 && this.eliteSpawn <= 0
      const p = this.player
      const a = this.random() * Math.PI * 2
      const dx = Math.cos(a) * 470,
        dy = Math.sin(a) * 270
      const x = p.x + (p.x + dx < 25 || p.x + dx > SIZE - 25 ? -dx : dx)
      const y = p.y + (p.y + dy < 25 || p.y + dy > SIZE - 25 ? -dy : dy)
      if (spawnElite) {
        this.eliteSpawn = 24
        const elite = new EliteEnemy(x, y, this.rule.hp, this.level)
        if (this.level === 0) clearCrystal(elite)
        this.enemies.push(elite)
        this.fx('burst', elite, 56, '✦ Ác linh dị biến!', 1.0)
      } else {
        const enemy = new Enemy(x, y, this.rule.hp)
        if (this.level === 0) clearCrystal(enemy)
        this.enemies.push(enemy)
      }
    }
  }
  projectiles(dt) {
    const targets = this.vines.length ? this.vines.concat(this.enemies) : this.enemies
    this.shots = this.shots.filter((s) => {
      if (!this.boss.hp) return false
      const x = s.x,
        y = s.y
      move(s, s.angle, dt * 810)
      if (this.level === 0 && crystalBlocks(s, x, y)) {
        this.fx('hit', s, 13, '', 0.16)
        return false
      }
      s.travel += dt * 810
      for (const e of targets) {
        if (!e.sleep && e.hp > 0 && distance(s, e) < s.r + e.r) {
          this.damage(e, s.power * Math.max(32, attack - s.travel * 0.029), false)
          return false
        }
      }
      return s.travel < (s.range ?? 900) && s.x >= 0 && s.y >= 0 && s.x <= SIZE && s.y <= SIZE
    })
    const p = this.player
    if (!this.boss.hp) {
      this.hazards = []
      return
    }
    const active = this.hazards
    this.hazards = []
    const remaining = active.filter((h) => {
      if (!this.boss.hp) return false
      h.left -= dt
      if (h.kind === 'spark' || h.kind === 'thorn' || h.kind === 'shard' || h.kind === 'solarbeam') {
        const x = h.x,
          y = h.y
        move(h, h.angle, h.speed * dt)
        if (this.level === 0 && crystalBlocks(h, x, y)) return false
        if (distance(p, h) < p.r + h.r) {
          this.hurt(h.power)
          return false
        }
        return h.left > 0 && h.x > -20 && h.x < SIZE && h.y > 0 && h.y < SIZE
      }
      if (h.kind === 'pull') {
        if (!p.dash && distance(p, h) < h.r && distance(p, h) > 32) {
          move(p, heading(p, h), dt * 180)
          confine(p)
        }
        return h.left > 0
      }
      if (h.left > 0) return true
      if (h.kind === 'jump') {
        this.boss.x = center.x
        this.boss.y = center.y
        move(this.boss, heading(center, h), Math.min(470, distance(center, h)))
        confine(this.boss)
        if (this.level === 0) clearCrystal(this.boss)
      }
      if (h.kind === 'planet') {
        if (h.shards) {
          for (let i = 0; i < 5; i++) {
            this.warn('shard', h, 9, 2.8, 12)
            Object.assign(this.hazards.at(-1), {
              angle: -Math.PI / 2 + (i * Math.PI * 2) / 5,
              speed: 265,
            })
          }
        }
        this.fx('planet', h, h.r, '', 0.56)
        this.shake = Math.max(this.shake, 0.15)
      } else if (h.kind === 'blast') {
        this.fx('fireburst', h, h.r)
        this.effects.push({
          kind: 'scorch',
          source: '',
          x: h.x,
          y: h.y,
          angle: 0,
          r: h.r,
          text: '',
          duration: 2.6,
          left: 2.6,
        })
        this.shake = Math.max(this.shake, 0.24)
      } else {
        this.fx('burst', h, h.r)
      }
      if (distance(p, h) < p.r + h.r) this.hurt(h.power, h.pierce)
      return false
    })
    if (this.boss.hp) this.hazards.push(...remaining)
  }
  field() {
    // A moving player sees different warning patterns on each map, even before the boss.
    if (this.fieldTimer || this.boss.awakening) return
    const p = this.player
    const active = !this.boss.sleep
    this.fieldTimer = active ? 3.5 : 7.5
    const axis = p.move ? p.direction : heading(center, p)
    if (this.level === 0) {
      if (!active) return
      const target = { x: p.x, y: p.y }
      if (p.move) move(target, axis, 142)
      this.warn('bolt', target, 64, 1, Math.round(this.rule.power * 0.6))
    } else if (this.level === 1) {
      // The gaps between spines are wide enough to pass without taking damage.
      for (const i of [-2, -1, 1, 2]) {
        const root = { x: p.x, y: p.y }
        move(root, axis, 148)
        move(root, axis + Math.PI / 2, i * 114)
        this.warn('root', root, 50, 1.08, active ? Math.round(this.rule.power * 0.5) : 7)
      }
    } else {
      for (let i = 0; i < (active ? 5 : 3); i++) {
        const impact = { x: p.x, y: p.y }
        move(impact, axis + Math.PI / 4, i * 96)
        this.warn(
          'blast',
          impact,
          70,
          0.96 + i * 0.14,
          active ? Math.round(this.bossPower * 0.55) : 9,
          false,
          true,
        )
      }
    }
  }
  step(dt, input) {
    if (this.result) return
    this.time += dt
    tick(this, dt, ['shake'])
    if (this.outcomeDelay) {
      tick(this, dt, ['outcomeDelay'])
      this.effects = this.effects.filter((f) => (f.left -= dt) > 0)
      if (!this.outcomeDelay) this.result = this.player.defeated ? 'lost' : 'won'
      return
    }
    // Dramatic Boss Death sequence (1.8s delay before victory)
    if (this.bossDying > 0) {
      this.bossDying = Math.max(0, this.bossDying - dt)
      this.effects = this.effects.filter((f) => (f.left -= dt) > 0)
      this.deathBurst -= dt
      if (this.deathBurst <= 0 && this.bossDying > 0.35) {
        this.deathBurst = 0.22
        const ox = (this.random() - 0.5) * 120
        const oy = (this.random() - 0.5) * 120
        this.fx(
          this.level === 2 ? 'fireburst' : 'burst',
          { x: this.boss.x + ox, y: this.boss.y + oy },
          75 + this.random() * 45,
        )
        this.shake = 0.25
      }
      if (this.bossDying === 0) {
        this.fx('wave', this.boss, 320, '', 0.7)
        this.outcomeDelay = 0.85
      }
      return
    }
    // Dramatic Miku Death sequence (1.6s delay before defeat screen)
    if (this.playerDying > 0) {
      this.playerDying = Math.max(0, this.playerDying - dt)
      this.effects = this.effects.filter((f) => (f.left -= dt) > 0)
      if (this.playerDying === 0) this.outcomeDelay = 0.85
      return
    }
    if (this.boss.sleep) {
      const remaining = this.musicRemaining?.(dt)
      if (remaining !== Infinity) this.bossIn = remaining ?? Math.max(0, this.bossIn - dt)
      if (this.bossIn === 0) this.wakeBoss()
    }
    if (this.boss.collapse) {
      this.effects = this.effects.filter((f) => (f.left -= dt) > 0)
      this.collapseStep(dt, input)
      return
    }
    tick(this, dt, ['fieldTimer', 'spawn', 'eliteSpawn', 'supply', 'bandage'])

    this.effects = this.effects.filter((f) => {
      if (f.kind === 'burn') {
        f.x = this.player.x
        f.y = this.player.y
      }
      return (f.left -= dt) > 0
    })
    this.field()
    this.wave()
    if (this.level === 1) growVines(this, dt)
    this.player.update(this, dt, input)
    this.projectiles(dt)
    if (this.vines.length) this.vines = this.vines.filter((v) => v.hp > 0)
    if (!this.boss.hp) {
      this.shots = []
      return
    }
    this.enemies = this.enemies.filter((e) => e.boss || e.hp > 0)
    for (const e of this.enemies) {
      if (e.hp <= 0 || !this.boss.hp) continue
      if (!e.boss && !e.rush && distance(e, this.player) > 1020) {
        const at = this.nearby(545)
        e.x = at.x
        e.y = at.y
        confine(e)
        if (distance(e, this.player) < 250) move(e, heading(this.player, center), 320)
      }
      e.update(this, dt)
    }
    if (this.player.hp <= 0) {
      this.playerDying ||= 1.6
      this.player.defeated = true
    } else if (this.boss.hp) this.spawnItems(dt)
  }
}