import { drawMiku, getMikuImage, heroScale } from './miku.js'
import { getSpriteCanvas } from './pixel-art.js'
import { getBossCanvas } from './boss-art.js'
import { loadPack } from './asset-pack.js'
import { Arena } from './arena.js'
import {
  countdown,
  skills,
  petName,
  levels,
  pets,
  center,
  SIZE,
  distance,
  heading,
} from './rules.js'

export class View {
  constructor(canvas) {
    this.c = canvas.getContext('2d', { alpha: false })
    this.images = {}
    this.compact = matchMedia('(pointer:fine) and (max-aspect-ratio:11/10) and (min-height:420px)')
    this.board = canvas.parentElement
    this.portrait = document.createElement('canvas')
    this.portrait.width = this.portrait.height = 64
    const icon = this.portrait.getContext('2d')
    const av = getMikuImage('avatar-128') || getMikuImage('avatar')
    if (av) icon.drawImage(av, 0, 0, 64, 64)
    else {
      icon.translate(32, 48)
      drawMiku(icon, { dir: 1, angle: 0, portrait: true }, 0)
    }
    document.querySelector('link[rel=icon]').href = this.portrait.toDataURL()
    this.hud = document.querySelector('#compact')
    this.coarse = matchMedia('(pointer:coarse)')
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    this.skills = [...document.querySelectorAll('[data-skill]')]
    this.arena = new Arena(this.c, this.images, this.hero.bind(this), this.motion.matches)
    this.motion.onchange = () => {
      this.arena.reduced = this.motion.matches
    }
  }
  async load(level) {
    const { boss } = levels[level]
    const spriteKeys = [
      'Barrier',
      'Healing',
      'Bulk_up',
      'Love',
      'Big_Love',
      'CuteBandage',
      'Song',
      'Bullet',
      'Negi_Follow',
      'Note_Follow',
      'Yukine_Follow',
    ]
    for (const key of spriteKeys) {
      if (!this.images[key]) this.images[key] = getSpriteCanvas(key)
    }
    for (const pose of [
      'Left',
      'Right',
      'Sleep0',
      'Sleep1',
      'Sleep2',
      'Sleep3',
      'skill1',
      'skill2',
      'skill3',
    ]) {
      const name = boss + '_' + pose
      if (!this.images[name]) this.images[name] = getBossCanvas(name)
    }
    const maps = [['PyCave0', 'PyCave1'], ['Grass'], ['Space']][level]
    for (const name of ['PyCave0', 'PyCave1', 'Grass', 'Space']) {
      if (!maps.includes(name)) delete this.images[name]
    }
    const scenePack = await loadPack('packs/scenes.pak.gz')
    await Promise.all(
      maps.map(async (name) => {
        if (this.images[name]) return
        this.images[name] = await scenePack.getImage(name)
      }),
    )
  }
  hero(c, p, t) {
    c.save()
    c.translate(Math.round(p.x), Math.round(p.y))
    c.save()
    c.scale(heroScale, heroScale)
    drawMiku(c, p, t)
    c.restore()
    if (p.beam || p.shotPose > 0.055 || p.dash || p.defeated) {
      c.restore()
      return
    }
    c.rotate(p.angle)
    c.beginPath()
    c.moveTo(62, 0)
    c.lineTo(45, -9)
    c.lineTo(49, 0)
    c.lineTo(45, 9)
    c.closePath()
    c.lineWidth = 3
    c.strokeStyle = '#15132f'
    c.stroke()
    c.fillStyle = '#fff'
    c.fill()
    c.restore()
  }

  box(x, y, w, h, fill) {
    this.c.fillStyle = fill
    this.c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  text(str, x, y, color = '#fff', size = 18, align = 'left') {
    const c = this.c
    c.fillStyle = color
    c.font = '700 ' + size + 'px Commissioner, sans-serif'
    c.textAlign = align
    c.fillText(str, x, y)
  }

  bar(x, y, w, ratio, color, height = 16) {
    this.box(x, y, w, height, '#050922')
    this.box(x + 2, y + 2, w - 4, height - 4, '#484769')
    const fill = Math.round((w - 4) * Math.min(1, Math.max(0, ratio)))
    this.box(x + 2, y + 2, fill, height - 4, color)
    this.box(x + 2, y + 2, fill, 2, '#ffffff70')
    for (let i = 1; i < 10; i++) this.box(x + (w * i) / 10, y + 2, 2, height - 4, '#12132f70')
  }

  radar(w, cam) {
    const c = this.c
    const p = w.player
    const size = 112
    const scale = size / SIZE
    const x = cam.width - size - 18
    const y = this.coarse.matches
      ? Math.max(92, Math.ceil((57 * 675) / this.board.clientHeight))
      : 92
    c.save()
    c.translate(x, y)
    const px = p.x - cam.x
    const py = p.y - cam.y
    if (px > x - 65 && py < y + size + 65) c.globalAlpha = 0.34
    this.box(-5, -5, size + 10, size + 10, '#0a0e27')
    this.box(-3, -3, size + 6, size + 6, '#95cddb')
    this.box(0, 0, size, size, '#141638')
    for (let k = 1; k < 4; k++) {
      this.box((k * size) / 4, 0, 1, size, '#41436b')
      this.box(0, (k * size) / 4, size, 1, '#41436b')
    }
    const vx = Math.round(cam.x * scale)
    const vy = Math.round((cam.y + 73) * scale)
    c.strokeStyle = '#95cddb'
    c.lineWidth = 1
    c.strokeRect(vx + 0.5, vy + 0.5, Math.round(cam.width * scale) - 1, Math.round(541 * scale) - 1)
    this.box(vx, vy, cam.width * scale, 541 * scale, '#8cdbff22')
    if (!w.boss.sleep) {
      this.box(size / 2 - 5, size / 2 - 1, 10, 2, '#ffe39e')
      this.box(size / 2 - 1, size / 2 - 5, 2, 10, '#ffe39e')
    }
    for (const e of w.enemies) {
      if (e.boss && e.sleep) continue
      const u = e.x * scale
      const v = e.y * scale
      if (!e.boss) this.box(u - 2, v - 2, 4, 4, '#fff4cd')
      else {
        this.box(u - 5, v - 3, 10, 6, '#ff689b')
        this.box(u - 3, v - 5, 6, 10, '#ff689b')
      }
    }
    this.box(p.x * scale - 4, p.y * scale - 4, 8, 8, '#131e3b')
    this.box(p.x * scale - 3, p.y * scale - 3, 6, 6, '#59fff3')
    c.restore()
  }

  direction(w, cam, goCenter) {
    const { player, boss } = w
    const bx = boss.x - cam.x
    const by = boss.y - cam.y
    if (!goCenter && bx >= 0 && bx <= cam.width && by >= 73 && by <= 614) return
    const target = goCenter ? center : boss
    const angle = heading(player, target)
    const px = player.x - cam.x
    const py = player.y - cam.y
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const range = Math.min(
      208,
      distance(player, target),
      dx ? (dx > 0 ? cam.width - 70 - px : 70 - px) / dx : Infinity,
      dy ? (dy > 0 ? 535 - py : 110 - py) / dy : Infinity,
    )
    const x = px + dx * Math.max(110, range)
    const y = py + dy * Math.max(110, range)
    const color = goCenter ? '#ffed93' : '#ff8eaf'
    const c = this.c
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.fillStyle = color
    c.strokeStyle = '#121434'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(14, 0)
    c.lineTo(-9, -12)
    c.lineTo(-9, 12)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
    this.box(x - 48, y + 18, 96, 25, '#111438')
    this.text(goCenter ? 'Trung tâm' : w.rule.boss, x, y + 36, color, 16, 'center')
  }

  pet(p) {
    const active = p.petPulse > 0
    const color = active ? '#fff49a' : '#8ceefb'
    this.box(410, 15, 42, 42, color)
    this.box(413, 18, 36, 36, '#283560')
    this.c.drawImage(this.images[p.pet + '_Follow'], 414, 19, 34, 34)
    this.text(petName(p.pet), 462, 31, color)
    this.text(Math.ceil(p.petTimer) + ' s', 570, 31, '#fff', 17, 'right')
    this.bar(462, 42, 108, 1 - p.petTimer / pets[p.pet].period, color, 12)
  }

  draw(w) {
    const width = this.compact.matches
      ? 660
      : Math.round((675 * this.board.clientWidth) / Math.max(1, this.board.clientHeight))
    if (this.c.canvas.width !== width) this.c.canvas.width = width
    const cam = this.arena.draw(w)
    const p = w.player
    const b = w.boss
    const goCenter =
      !w.outcomeDelay && (b.sleep ? w.bossIn <= 5 : w.level !== 2) && distance(p, center) > 710
    this.c.imageSmoothingEnabled = false
    this.radar(w, cam)
    if (!w.outcomeDelay && (!b.sleep || goCenter)) this.direction(w, cam, goCenter)
    if (
      (b.awakening > 0 && b.awakening <= 0.85) ||
      (w.bossDying > 0 && w.bossDying <= 0.95) ||
      (w.playerDying > 0 && w.playerDying <= 0.8)
    ) {
      const msg =
        w.playerDying > 0
          ? 'Miku đã kiệt sức…'
          : w.bossDying > 0
            ? '✦ ' + w.rule.boss + ' đã tan biến!'
            : '⚠ Dream ' + (w.level + 1) + ' · ' + w.rule.boss + ' thức giấc!'
      const accent = w.playerDying > 0 ? '#ff8ca8' : w.bossDying > 0 ? '#98f7ff' : '#ffe066'
      this.box(width / 2 - 210, 96, 420, 44, '#13102ee6')
      this.box(width / 2 - 210, 96, 420, 3, accent)
      this.box(width / 2 - 210, 137, 420, 3, accent)
      this.text(msg, width / 2, 125, accent, 22, 'center')
    }
    this.box(0, 0, width, 73, '#111431')
    this.box(0, 70, width, 3, '#367787')
    this.box(12, 9, 54, 54, '#98e7ee')
    this.box(14, 11, 50, 50, '#1c2944')
    this.c.save()
    this.c.imageSmoothingEnabled = true
    this.c.drawImage(this.portrait, 14, 11, 50, 50)
    this.c.restore()
    for (const [i, stat, color] of [
      [0, 'HP', '#79f4b0'],
      [1, 'LP', '#ff95bf'],
    ]) {
      const y = 13 + i * 28
      const n = p[stat.toLowerCase()]
      this.text(stat, 77, y + 15, color)
      this.bar(111, y, 142, n / (i ? 100 : p.maxHp), color, 18)
      this.text(n, 262, y + 15)
    }
    this.text('♫  ' + p.notes + '/5', 314, 28, '#93f3ff')
    this.text('Khiên  ' + p.shield, 314, 55, '#d5d3ff', 16)
    this.pet(p)
    const remain = Math.ceil(w.bossIn)
    // Adapt Dream label & Boss bar smoothly so narrow viewports never clip or collide with Pause
    const rightEdge = width - 78
    const wide = width >= 1070
    const bossBarW = wide ? 228 : Math.max(140, Math.min(220, rightEdge - 660))
    const bossBarX = wide ? 759 : Math.max(590, rightEdge - bossBarW)
    const showDreamCenter = wide || bossBarX >= 705
    if (showDreamCenter) {
      const dreamX = wide ? 670 : Math.round((580 + bossBarX) / 2)
      this.text('Dream ' + (w.level + 1), dreamX, 29, '#8ceefb', 17, 'center')
      this.text(w.rule.name, dreamX, 54, '#fff', 22, 'center')
    }
    this.text(b.sleep ? w.rule.boss + ' · ♫' : w.rule.boss, bossBarX, 30)
    this.text(
      b.sleep
        ? Math.floor(remain / 60) + ':' + String(remain % 60).padStart(2, '0')
        : Math.ceil(b.hp) + ' / ' + b.maxHp,
      bossBarX + bossBarW,
      30,
      b.sleep ? '#ffe391' : '#ffbabf',
      17,
      'right',
    )
    this.bar(
      bossBarX,
      41,
      bossBarW,
      b.sleep ? w.bossIn / w.rule.duration : b.hp / b.maxHp,
      b.sleep ? '#fbce70' : '#ff6388',
    )
    let incoming
    for (const e of w.enemies) {
      if (e.rush?.left && (!incoming || e.rush.left < incoming.rush.left)) incoming = e
    }
    let hint = b.sleep ? 'Ác linh đã hạ  ·  ' + w.kills : 'Hạ ' + w.rule.boss
    if (p.buff) hint = 'ATK +20% · 0,3 s · ' + Math.ceil(p.buff) + ' s'
    if (p.lp < 2) hint = 'Nhặt tim để hồi LP'
    if (p.beam) hint = 'Beam · ' + countdown(p.beam) + ' s · Đã khóa hướng'
    if (b.awakening && b.awakening <= 0.85) hint = w.rule.boss + ' xuất hiện!'
    const caught = w.vines.some((v) => v.grabbing)
    if (caught) hint = 'Dừng để bắn gốc hoặc lướt'
    if (goCenter) hint = 'Đến giữa bản đồ'
    if (p.hintTime) hint = p.hint
    if (w.outcomeDelay) hint = p.defeated ? 'Giấc mơ dang dở' : 'Đã cứu được nốt nhạc'
    if (incoming)
      hint =
        (incoming.boss ? 'Sun' : 'CometOrb') +
        (incoming.rush.tracking ? ' · Đang bám · ' : ' · Né ngang! · ') +
        countdown(incoming.rush.left) +
        ' s'
    if (b.solarChannel > 0)
      hint = 'Diona đang hấp thụ mặt trời! Ngắt chiêu! · ' + countdown(b.solarChannel) + ' s'
    if (b.recovering > 0)
      hint = 'Sun đang hồi phục lõi sao · ' + countdown(b.recovering) + ' s'
    if (b.collapse) hint = 'Rời vòng đỏ!  ' + countdown(b.collapse) + ' s'
    this.box(0, 614, width, 61, '#111431')
    this.box(0, 614, width, 3, '#367787')
    const x = this.coarse.matches ? 230 : 24
    if (!this.coarse.matches || this.board.clientWidth <= 680)
      this.text(hint, x, 652, goCenter ? '#ffe391' : '#fff', this.coarse.matches ? 23 : 21)
    else if (incoming || b.collapse || caught) this.text(hint, x, 652, '#ffb8bd', 20)
    else if (p.buff > 0 || p.beam > 0)
      this.text(
        p.beam ? 'Beam · ' + countdown(p.beam) + ' s' : 'Note · 0,3 s',
        x,
        652,
        '#ffeb96',
        22,
      )
    if (!this.coarse.matches && width >= 980)
      this.text('Điểm ' + w.score, Math.min(610, width - 490), 652, '#ffe082', 19, 'center')
    const petText = petName(p.pet) + ' · ' + p.petEffect
    if (p.petPulse > 0 && !this.coarse.matches) this.text(petText, 425, 91, '#ffed93', 17)
    if ((this.compact.matches || this.coarse.matches) && this.hud) {
      const hud = [
        w.rule.name +
          ' · ' +
          (b.sleep
            ? w.rule.boss +
              ' ♫ ' +
              Math.floor(remain / 60) +
              ':' +
              String(remain % 60).padStart(2, '0')
            : w.rule.boss + ' ' + Math.ceil(b.hp) + ' HP') +
          ' · ' +
          w.score +
          'đ',
        'HP ' +
          p.hp +
          '/' +
          p.maxHp +
          '     LP ' +
          p.lp +
          '     ♫ ' +
          p.notes +
          '/5     Khiên ' +
          p.shield,
        p.petPulse > 0 && !goCenter && !incoming && !b.collapse && !caught ? petText : hint,
      ]
      hud.forEach((line, i) => {
        if (this.hud.children[i].textContent !== line) this.hud.children[i].textContent = line
      })
    }
    this.skills.forEach((button) => {
      const key = button.dataset.skill
      const state = p.availability(key, b.collapse)
      const cost = key === 'Space' ? '1 ♫' : skills[key].lp + ' LP'
      const status = [state.wait, state.reason].filter(Boolean).join(' · ') || cost
      const text = button.querySelector('small')
      if (text.textContent !== status) {
        text.textContent = status
        button.title = skills[key].name + ' · ' + status
        button.classList.toggle('ready', state.ready)
      }
    })
  }
}
