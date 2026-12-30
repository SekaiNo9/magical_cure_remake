import { crystalBlocks } from '../src/crystals.js'
import { plant } from '../src/vines.js'
import { manual } from '../src/handbook.js'
import { decodeProgress } from '../src/progress.js'
import { replay } from './route.mjs'
import { center, cameraFor, SIZE } from '../src/rules.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.js'
import { Enemy, EliteEnemy } from '../src/bosses.js'

const idle = { dx: 0, dy: 0 }
const dt = 1 / 60
function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

test('Đạn thường không thể tiêu hết LP, khiên chặn 3 đòn và cộng dồn tối đa 5', () => {
  const w = new World(0, 'Negi')
  const p = w.player
  p.update(w, dt, { ...idle, skill: 'J' })
  assert.deepEqual([p.shield, p.lp], [3, 64])
  p.lp = 100
  p.update(w, dt, { ...idle, skill: 'J' })
  assert.deepEqual([p.shield, p.lp], [3, 100])
  assert.equal(p.availability('J').wait, '6.0s')
  for (let i = 0; i < 359; i++) p.update(w, dt, idle)
  p.lp = 100
  p.update(w, dt, { ...idle, skill: 'J' })
  assert.deepEqual([p.shield, p.lp], [5, 65])
  assert.equal(p.availability('K').reason, 'Thiếu 15 LP')
  w.shots.length = 0
  p.lp = 2
  for (let i = 0; i < 60; i++) p.update(w, dt, idle)
  assert.equal(p.lp, 1)
  assert.equal(w.shots.length, 1)
  w.enemies.push(new Enemy(p.x - 50, p.y, 50))
  for (let i = 0; i < 5; i++) {
    p.invuln = 0
    w.hurt(20)
  }
  assert.deepEqual([p.hp, p.shield, w.enemies[1].hp], [120, 0, 15])
})

test('K xuyên theo đường thẳng đủ 15 nhịp, L không tiêu nốt', () => {
  const w = new World(0, 'Negi')
  const p = w.player
  w.enemies.push(
    new Enemy(p.x + 70, p.y, 500),
    new Enemy(p.x + 810, p.y, 500),
    new Enemy(p.x + 100, p.y + 140, 500),
  )
  p.notes = 5
  p.update(w, dt, { ...idle, skill: 'L' })
  assert.equal(p.notes, 5)
  p.lp = 80
  w.drop('Love', p)
  p.update(w, dt, { ...idle, skill: 'K' })
  assert.equal(w.enemies[1].hp, 500)
  for (let i = 1; i < 90; i++) p.update(w, dt, idle)
  w.spawnItems(dt)
  assert.deepEqual(
    w.enemies.slice(1).map((e) => e.hp),
    [275, 275, 500],
  )
  assert.equal(p.lp, 6)
  p.update(w, dt, { ...idle, skill: 'L' })
  assert.equal(p.notes, 5)
})

test('Negi, Yukine và Note đúng thời gian và hiệu ứng', () => {
  for (const [name, sec] of [
    ['Negi', 8],
    ['Yukine', 25],
    ['Note', 20],
  ]) {
    const w = new World(0, name)
    const p = w.player
    p.hp = 40
    for (let t = 0; t < sec * 60 - 1; t++) p.update(w, dt, idle)
    assert.deepEqual([p.hp, p.shield, p.buff], [40, 0, 0])
    p.update(w, dt, idle)
    p.update(w, dt, idle)
    if (name === 'Negi') assert.equal(p.hp, 53)
    if (name === 'Yukine') assert.equal(p.shield, 1)
    if (name === 'Note') {
      assert.ok(p.buff > 4.96)
      const e = new Enemy(200, 100, 100)
      w.damage(e, 10)
      assert.equal(e.hp, 88)
      for (let t = 0; t < 301; t++) p.update(w, dt, idle)
      assert.equal(p.buff, 0)
    }
  }
})

test('Các cơ chế đặc trưng của ba giấc mơ', () => {
  const a = new World(0, 'Note')
  const b = a.boss
  b.sleep = false
  b.hp = 249
  b.cool = 0
  b.cycle = 1
  a.player.shield = 1
  b.update(a, dt)
  assert.ok(a.hazards.some((h) => h.pierce))
  a.projectiles(0.9)
  assert.equal(a.player.hp, 80)
  assert.equal(a.player.shield, 1)
  const g = new World(
    1,
    'Note',
    () => {},
    () => 0,
  )
  g.damage(new Enemy(400, 250, 70), 10)
  assert.equal(g.player.hp, 98)
  Object.assign(g.boss, { sleep: false, hp: 230, cool: 0, cycle: 2 })
  g.boss.update(g, dt)
  for (let i = 0; i < 80; i++) g.boss.update(g, dt)
  assert.ok(g.boss.hp > 230)
  g.damage(g.boss, 80)
  g.boss.update(g, dt)
  assert.equal(g.boss.skill, 0)
  const s = new World(2, 'Note')
  s.damage(new Enemy(450, 270, 90), 100)
  assert.equal(s.hazards[0].kind, 'planet')
  assert.equal(s.hazards[0].meteor, false)
  s.projectiles(1)
  assert.ok(s.effects.some((f) => f.kind === 'planet'))
  assert.ok(!s.effects.some((f) => f.kind === 'scorch'))
  Object.assign(s.boss, { sleep: false, cool: 0, cycle: 1 })
  s.boss.update(s, dt)
  assert.ok(s.hazards.some((h) => h.kind === 'pull'))
  const before = s.player.x
  s.projectiles(0.1)
  assert.ok(s.player.x > before)
})

test('Chạy trọn từng màn bằng điều khiển, thấy đủ 3 chiêu và thử thua khi đứng yên', () => {
  for (let level = 0; level < 3; level++) {
    const { w, seen } = replay(level)
    assert.equal(w.result, 'won')
    assert.ok(w.kills > 0 && !w.bossIn)
    assert.ok(seen.size >= 3)
    const loss = new World(level, 'Negi', () => {}, seeded(1))
    for (let i = 0; i < 60 * 350 && !loss.result; i++) loss.step(dt, idle)
    assert.equal(loss.result, 'lost')
    const t = loss.time
    loss.step(dt, idle)
    assert.equal(loss.time, t)
  }
})
test('Tự bắn mỗi 30 nhịp và giữ hướng cuối khi thả WASD hoặc cần ảo', () => {
  const shots = []
  let frame = 0
  const w = new World(0, 'Note', (kind) => {
    if (kind === 'shot') shots.push(frame)
  })
  for (; frame < 91; frame++) {
    const input = frame === 20 ? { dx: -1, dy: -1 } : frame === 75 ? { dx: 0, dy: 1 } : idle
    w.player.update(w, dt, input)
  }
  assert.deepEqual(shots, [0, 30, 60, 90])
  assert.deepEqual(
    w.shots.map((s) => s.angle),
    [0, (-3 * Math.PI) / 4, (-3 * Math.PI) / 4, Math.PI / 2],
  )
})
test('Kỹ năng dùng LP trước đạn thường, không bắn trong lúc lướt, bắn tia hoặc boss thức giấc', () => {
  for (const [skill, lp] of [
    ['J', 35],
    ['K', 80],
  ]) {
    const w = new World(0, 'Negi')
    const p = w.player
    Object.assign(p, { notes: 5, lp })
    p.update(w, dt, { ...idle, skill })
    assert.equal(p.lp, 0)
    p.update(w, dt, { ...idle, skill: 'Space' })
    assert.equal(p.notes, 4)
    assert.equal(p.beam, 0)
    p.lp = 100
    for (let i = 0; i < 8; i++) p.update(w, dt, idle)
    assert.equal(w.shots.length, 0)
  }
  const w = new World(0, 'Negi')
  w.wakeBoss()
  for (let i = 0; i < 80; i++) w.step(dt, idle)
  assert.equal(w.shots.length, 0)
  for (let i = 0; i < 20; i++) w.step(dt, idle)
  assert.equal(w.shots.length, 1)
})
test('Bỏ qua cookie hỏng, chỉ chấp nhận màn và pet đã biết', () => {
  for (const bad of [
    '{',
    null,
    { level: 3, pet: 'Note' },
    { level: 1, pet: 'constructor' },
    { level: '1', pet: 'Negi' },
  ])
    assert.deepEqual(decodeProgress(bad), { level: 0, pet: 'Negi', complete: false })
  assert.deepEqual(decodeProgress('{"level":1,"pet":"Note","complete":true}'), {
    level: 1,
    pet: 'Note',
    complete: false,
  })
})
test('Camera có biên, boss đến đúng giờ giữa bản đồ và đổi nhạc một lần dù đứng xa', () => {
  const audio = []
  const w = new World(1, 'Negi', (kind) => audio.push(kind))
  const p = w.player
  assert.equal(w.boss.x, SIZE / 2)
  assert.equal(w.boss.y, SIZE / 2)
  assert.deepEqual(cameraFor({ x: 0, y: 0 }), { x: 0, y: -73 })
  assert.deepEqual(cameraFor({ x: SIZE, y: SIZE }), { x: SIZE - 1200, y: SIZE - 614 })
  assert.equal(w.bossIn, w.rule.duration)
  w.bossIn = 0.001
  w.musicRemaining = () => 47
  p.x = 100
  w.step(dt, idle)
  assert.ok(w.boss.sleep && !audio.includes('boss'))
  w.musicRemaining = () => 0
  w.step(dt, idle)
  assert.ok(!w.boss.sleep && w.boss.awakening > 0)
  for (let i = 0; i < 280; i++) w.step(dt, idle)
  assert.equal(w.boss.awakening, 0)
  assert.ok(w.enemies.length + w.kills >= 3)
  assert.equal(audio.filter((kind) => kind === 'boss').length, 1)
  assert.equal(w.boss.x, center.x)
  assert.equal(w.boss.y, center.y)
})
test('Phản đòn của hoa làm vỡ khiên không được tính trùng lượt hạ quái', () => {
  const w = new World(
    1,
    'Negi',
    () => {},
    () => 0,
  )
  w.player.shield = 1
  const flower = new Enemy(w.player.x + 50, w.player.y, 70)
  w.enemies.push(flower)
  w.damage(flower, 40)
  assert.equal(w.kills, 1)
  assert.equal(w.drops.length, 1)
})
test('HUD chỉ báo phần hồi thực nhận khi HP và LP gần đầy', () => {
  const w = new World(0, 'Negi')
  const p = w.player
  Object.assign(p, { hp: 119, lp: 98, petTimer: 0 })
  p.update(w, dt, idle)
  assert.equal(p.petEffect, '+1 HP')
  w.drop('Love', p)
  w.spawnItems(dt)
  assert.equal(w.effects.at(-1).text, '+3 LP')
  assert.deepEqual([p.hp, p.lp], [120, 100])
})
test('Có thể bật Beam khi chạy, đổi hướng đi và hết nốt vẫn giữ tia. Yukino làm chậm 20%', () => {
  const w = new World(0, 'Yukine')
  const p = w.player,
    e = new Enemy(p.x + 100, p.y, 500)
  w.enemies.push(e)
  const x = p.x,
    y = p.y
  p.update(w, dt, { dx: 1, dy: 0, skill: 'K' })
  assert.ok(p.x > x)
  assert.equal(p.lp, 20)
  for (let i = 1; i < 12; i++) p.update(w, dt, idle)
  assert.equal(e.hp, 470)
  assert.equal(e.pace, 0.8)
  p.update(w, dt, { dx: 0, dy: -1, skill: 'Space' })
  assert.ok(p.beam && p.y < y && p.angle === 0)
  assert.equal(p.dash, 0)
  w.hurt(4)
  for (let i = 13; i < 90; i++) p.update(w, dt, { dx: 0, dy: i % 2 ? 1 : -1 })
  assert.equal(p.beamTicks, 15)
  assert.equal(p.beam, 0)
  assert.ok(!w.effects.some((f) => f.kind === 'beam'))
  assert.equal(e.hp, 275)
  for (let i = 0; i < 120; i++) e.update(w, dt)
  assert.equal(e.pace, 1)
})
test('Note đổi nhịp bắn thành 18 bước trong lúc tăng ATK', () => {
  const w = new World(0, 'Note')
  w.player.petTimer = 0
  for (let i = 0; i < 37; i++) w.player.update(w, dt, idle)
  assert.deepEqual(
    w.shots.map((s) => s.power),
    [1.2, 1.2, 1.2],
  )
})
test('Rễ Diona chỉ hồi tối đa 36 HP', () => {
  const w = new World(1, 'Note')
  const b = w.boss
  Object.assign(b, { sleep: false, cycle: 2, cool: 0, hp: 200 })
  for (let i = 0; i < 130; i++) b.update(w, dt)
  assert.ok(b.hp > 235 && b.hp <= 236.0001)
})

test('Diona dưới 30% HP hấp thụ mặt trời 5s (ngắt 100 dmg hoặc bắn 0.4s / 900 px/s + phát đón đầu)', () => {
  // Case 1: 70 dmg is NOT enough; >= 100 dmg interrupts while channeling
  const a = new World(1, 'Note')
  const ba = a.boss
  Object.assign(ba, { sleep: false, hp: 160, cool: 0 })
  ba.update(a, dt)
  assert.equal(ba.solarUsed, true)
  assert.equal(ba.skill, 4)
  assert.ok(ba.solarChannel > 4.9)
  assert.equal(a.hazards.length, 0)
  a.damage(ba, 146) // ~70 dmg post armor (< 100)
  ba.update(a, dt)
  assert.ok(ba.solarChannel > 0, '70 dmg chưa đủ ngắt hấp thụ mặt trời')
  a.damage(ba, 64) // +31 -> ~101 dmg post armor (>= 100)
  ba.update(a, dt)
  assert.equal(ba.solarChannel, 0)
  assert.equal(ba.solarBarrage, 0)
  // Does not re-trigger once used
  ba.recovery = 0
  ba.update(a, dt)
  assert.equal(ba.solarChannel, 0)

  // Case 2: completes 5s absorption -> 30s solarbeam barrage (0.4s, 900 px/s, extra lead shot every 5th)
  const b = new World(1, 'Note')
  const bb = b.boss
  Object.assign(bb, { sleep: false, hp: 160, cool: 0 })
  bb.update(b, dt)
  for (let i = 0; i < 305; i++) bb.update(b, dt)
  assert.equal(bb.solarChannel, 0)
  assert.ok(bb.solarBarrage > 29.8)
  bb.cool = 0
  bb.cycle = 0
  bb.update(b, dt)
  const firstShot = b.hazards.filter((h) => h.kind === 'solarbeam')
  assert.equal(firstShot.length, 1)
  assert.equal(firstShot[0].power, 5)
  assert.equal(firstShot[0].speed, 900)
  assert.ok(!b.hazards.some((h) => h.kind === 'seed'))
  // Advance through 4 more shots (shot #5 fires 1 direct + 1 lead beam = 2 beams!)
  b.hazards.length = 0
  for (let i = 0; i < 4; i++) {
    bb.solarShot = 0
    b.hazards.length = 0
    bb.update(b, dt)
  }
  const fifthShot = b.hazards.filter((h) => h.kind === 'solarbeam')
  assert.equal(fifthShot.length, 2, 'phát thứ 5 phải bắn thêm 1 tia đón đầu')
  assert.equal(fifthShot[1].speed, 900)
  assert.equal(fifthShot[1].power, 5)
})

test('Ác linh dị biến xuất hiện sau 22s, Quá tải dưới 40% HP và thưởng +15 LP + giảm cooldown', () => {
  const w = new World(0, 'Negi', () => {}, seeded(7))
  w.time = 23
  w.eliteSpawn = 0
  w.spawn = 0
  w.wave()
  const elite = w.enemies.find((e) => e.elite)
  assert.ok(elite)
  w.damage(elite, Math.ceil(elite.hp * 0.8))
  elite.update(w, dt)
  assert.equal(elite.overloaded, true)
  w.player.lp = 50
  w.player.cooldown.J = 5
  w.player.cooldown.K = 8
  w.damage(elite, 500)
  assert.equal(w.eliteKills, 1)
  assert.equal(w.score, 250)
  assert.equal(w.player.lp, 65)
  assert.equal(w.player.cooldown.J, 3)
  assert.equal(w.player.cooldown.K, 6)
})

test('Pycachu Hit & Run phạt đứng quá gần và chạy quá xa', () => {
  const nearW = new World(0, 'Negi')
  const nb = nearW.boss
  Object.assign(nb, { sleep: false, cool: 0, x: center.x, y: center.y })
  nearW.player.x = center.x + 100
  nearW.player.y = center.y
  nb.update(nearW, dt)
  const selfBolt = nearW.hazards.find((h) => h.kind === 'bolt')
  assert.ok(selfBolt && selfBolt.r === 120)

  const farW = new World(0, 'Negi')
  const fb = farW.boss
  Object.assign(fb, { sleep: false, cool: 0, x: center.x, y: center.y })
  farW.player.x = center.x + 420
  farW.player.y = center.y
  fb.update(farW, dt)
  assert.ok(farW.hazards.some((h) => h.kind === 'bolt' && h.r === 84))
  assert.ok(farW.hazards.some((h) => h.kind === 'jump'))
})

test('Độ trễ hoạt ảnh khi boss hạ gục và khi Miku kiệt sức', () => {
  const w = new World(2, 'Negi')
  w.boss.sleep = false
  w.damage(w.boss, 5000)
  assert.ok(w.boss.collapse && !w.bossDying && !w.score)
  for (let i = 0; i < 144; i++) w.step(dt, idle)
  assert.equal(w.boss.hp, 1)
  assert.equal(w.boss.recovering, 2)
  for (let i = 0; i < 120; i++) w.step(dt, idle)
  assert.equal(w.boss.recovering, 0)
  assert.equal(w.boss.hp, 180)
  w.damage(w.boss, 5000)
  assert.ok(w.bossDying > 1.7)
  assert.equal(w.result, '')
  for (let i = 0; i < 120; i++) w.step(dt, idle)
  assert.equal(w.result, '')
  assert.ok(w.outcomeDelay > 0)
  for (let i = 0; i < 44; i++) w.step(dt, idle)
  assert.equal(w.result, 'won')
  assert.ok(w.score >= 3200)

  const l = new World(2, 'Negi')
  l.player.hp = 1
  l.hurt(10)
  assert.equal(l.player.defeated, true)
  assert.ok(l.playerDying > 1.5)
  assert.equal(l.result, '')
  for (let i = 0; i < 110; i++) l.step(dt, idle)
  assert.equal(l.result, '')
  assert.ok(l.outcomeDelay > 0)
  for (let i = 0; i < 44; i++) l.step(dt, idle)
  assert.equal(l.result, 'lost')
})

test('Thiên thạch Space tạo vụ nổ lửa và vết cháy âm ỉ khi chạm đất', () => {
  const w = new World(2, 'Negi')
  w.warn('blast', { x: w.player.x + 200, y: w.player.y }, 64, 0.05, 10, false, true)
  assert.equal(w.hazards[0].meteor, true)
  for (let i = 0; i < 6; i++) w.projectiles(dt)
  assert.ok(w.effects.some((f) => f.kind === 'fireburst'))
  assert.ok(w.effects.some((f) => f.kind === 'scorch'))
})

test('Nốt theo đúng chu kỳ, đầy 5 thì dừng, Dash bắt đầu chu kỳ mới', () => {
  for (const [pet, seconds] of [
    ['Negi', 15],
    ['Note', 13],
  ]) {
    const w = new World(
        2,
        pet,
        () => {},
        () => 0.5,
      ),
      p = w.player
    const songs = () => w.drops.filter((d) => d.kind === 'Song')
    const wait = (n) => {
      for (let i = 0; i < n; i++) w.spawnItems(dt)
    }
    wait(seconds * 60 - 1)
    assert.equal(songs().length, 0)
    wait(1)
    assert.equal(songs().length, 1)
    wait(seconds * 60)
    assert.equal(songs().length, 1)
    p.notes = 4
    w.drop('Song', p)
    wait(1)
    assert.equal(p.notes, 5)
    wait(40 * 60)
    assert.equal(songs().length, 0)
    p.update(w, dt, { ...idle, skill: 'Space' })
    assert.equal(p.notes, 4)
    wait(seconds * 60 - 1)
    assert.equal(songs().length, 0)
    wait(1)
    assert.equal(songs().length, 1)
    w.damage(new EliteEnemy(p.x, p.y, 90, 2), 1000)
    assert.equal(songs().length, 1)
  }
})

test('Dash ngắt Beam theo hướng chọn, giữ nguyên LP và không lướt xuyên biên', () => {
  const w = new World(2, 'Note'),
    p = w.player
  const { x, y } = p
  p.notes = 2
  p.update(w, dt, { ...idle, skill: 'K' })
  p.update(w, dt, { dx: 0, dy: 1, skill: 'Space' })
  assert.equal(p.beam, 0)
  assert.equal(p.notes, 1)
  assert.equal(p.lp, 20)
  assert.ok(!w.effects.some((f) => f.kind === 'beam'))
  w.hurt(36)
  assert.equal(p.hp, 100)
  for (let i = 1; i < 11; i++) p.update(w, dt, { dx: 1, dy: 0, skill: 'Space' })
  assert.equal(p.x, x)
  assert.ok(Math.abs(p.y - y - 232) < 1e-6)
  assert.equal(p.notes, 1)
  for (let i = 0; i < 8; i++) p.update(w, dt, idle)
  w.hurt(36)
  assert.equal(p.hp, 64)
  p.x = SIZE - p.r - 6
  p.update(w, dt, { dx: 1, dy: 0, skill: 'Space' })
  assert.equal(p.x, SIZE - p.r)
  assert.equal(w.effects.at(-1).dx, 6)
})

test('Sun khóa toàn bản đồ đủ hai giây và gây sát thương dọc đường đúng một lần', () => {
  const w = new World(2, 'Negi'),
    b = w.boss,
    p = w.player
  Object.assign(b, { sleep: false, cool: 0, x: 100, y: 100 })
  p.x = p.y = 4900
  b.update(w, dt)
  assert.equal(b.rush.left, 2)
  for (let i = 0; i < 90; i++) b.update(w, dt)
  p.x = p.y = 2350
  for (let i = 0; i < 30; i++) b.update(w, dt)
  assert.equal(b.x, 100)
  assert.equal(b.rush.x, 4900)
  for (let i = 0; i < 18; i++) b.update(w, dt)
  assert.equal(b.x, 4900)
  assert.equal(p.hp, 90)
  assert.equal(b.rush, null)
})

test('CometOrb chỉ lao trong tầm 430, vùng nhỏ và hủy khi bị hạ', () => {
  const w = new World(2, 'Negi'),
    p = w.player
  const e = new EliteEnemy(p.x + 431, p.y, 90, 2)
  e.cool = 0
  e.update(w, dt)
  assert.ok(!e.rush)
  e.update(w, dt)
  assert.equal(e.rush.left, 2)
  assert.equal(e.rush.radius, 52)
  p.x += 50
  for (let i = 0; i < 78; i++) e.update(w, dt)
  const lock = e.rush.x
  assert.equal(lock, p.x)
  p.x -= 50
  e.update(w, dt)
  assert.equal(e.rush.x, lock)
  w.damage(e, 1000)
  assert.equal(e.rush, null)
  assert.equal(w.hazards.at(-1).kind, 'planet')
})

test('Sun hút quái và vật phẩm ở góc xa, nổ giết quái để lại vùng nổ rồi mất 2s hồi phục pha 2', () => {
  const w = new World(2, 'Negi'),
    b = w.boss,
    p = w.player
  b.sleep = false
  p.x = p.y = 50
  const elite = new EliteEnemy(4950, 4950, 90, 2)
  w.enemies.push(elite, new Enemy(100, 4900, 90))
  w.drop('Love', p)
  w.drop('Song', elite)
  w.drop('CuteBandage', b)
  w.warn('blast', p, 90, 0.4, 20)
  w.damage(b, 5000)
  w.step(dt, { ...idle, skill: 'K' })
  assert.equal(p.lp, 100)
  assert.equal(p.cooldown.K, 0)
  assert.ok(p.x > 50 && elite.x < 4950 && w.drops[0].x > 50)
  for (let i = 1; i < 144; i++) w.step(dt, idle)
  assert.deepEqual([p.hp, b.hp, b.recovering, b.phase, w.bossPower], [21, 1, 2, 2, 36])
  assert.equal(w.enemies.length, 1)
  assert.equal(w.hazards.filter((h) => h.kind === 'planet').length, 2)
  assert.deepEqual([w.score, w.kills, w.drops.length], [0, 0, 0])
  assert.equal(w.result, '')
  for (let i = 0; i < 120; i++) w.step(dt, idle)
  assert.equal(b.recovering, 0)
  assert.equal(b.hp, 180)
  assert.equal(new World(2, 'Negi').bossPower, 30)
})

test('Dash thoát lõi sao và cắt bám mục tiêu pha hai vào cuối cảnh báo', () => {
  const w = new World(2, 'Negi'),
    b = w.boss,
    p = w.player
  b.sleep = false
  p.notes = 2
  w.damage(b, 5000)
  for (let i = 0; i < 144; i++) w.step(dt, { ...idle, skill: i === 120 ? 'Space' : null })
  assert.equal(p.hp, 120)
  assert.ok(p.x > b.x + 218)
  for (let i = 0; i < 120; i++) b.update(w, dt)
  b.cool = b.recovery = 0
  b.update(w, dt)
  assert.equal(b.rush.power, 36)
  p.y += 90
  for (let i = 0; i < 111; i++) b.update(w, dt)
  assert.equal(b.rush.y, p.y)
  const lock = p.y
  p.update(w, dt, { dx: 0, dy: 1, skill: 'Space' })
  b.update(w, dt)
  for (let i = 0; i < 26; i++) {
    p.update(w, dt, idle)
    b.update(w, dt)
  }
  assert.equal(b.y, lock)
  assert.equal(b.rush, null)
  assert.equal(p.invuln, 0)
  assert.equal(p.hp, 120)
})

test('Sổ tay mô tả dấu hiệu và cách tránh, giữ bí mật chiêu lật kèo', () => {
  for (const page of [7, 8, 9]) {
    const html = manual(page, false)
    assert.match(html, /Tinh anh/)
    assert.doesNotMatch(html, /hồi sinh|30%|99 dame|mạng thứ|xuyên khiên|hồi máu/i)
  }
  assert.match(manual(9, false), /2 giây/)
  assert.match(manual(4, false), /giữ hướng/)
  assert.match(manual(5, false), /13 giây/)
})
test('Nốt đến hạn khi Sun hút được giữ tới khung an toàn, khiên vỡ không kéo theo đòn cũ', () => {
  const w = new World(2, 'Note', () => {}, seeded(12)),
    p = w.player,
    b = w.boss
  w.note = 0.2
  p.shield = 1
  p.x = b.x
  b.sleep = false
  b.hp = 1
  w.warn('blast', p, 200, dt, 15)
  w.warn('pull', b, 1100, 1.6, 0)
  w.projectiles(dt)
  assert.ok(b.collapse)
  assert.deepEqual(w.hazards, [])
  for (let i = 0; i < 144; i++) w.step(dt, idle)
  assert.deepEqual(w.drops, [])
  assert.equal(w.note, 0)
  w.step(dt, idle)
  assert.equal(w.drops.filter((d) => d.kind === 'Song').length, 1)
  assert.equal(w.note, 13)
})
test('Cây Grass đứng yên, không phản sát thương, làm chậm rồi nhả khi bị hạ', () => {
  const w = new World(
    1,
    'Negi',
    () => {},
    () => 0,
  )
  const p = w.player
  const v = plant(p, 0, 82)
  w.vines.push(v)
  const { x, y } = v
  const start = p.x
  p.update(w, dt, { dx: -1, dy: 0 })
  assert.ok(v.grabbing)
  assert.ok(start - p.x < 2 && start - p.x > 1)
  for (let i = 0; i < 75; i++) {
    p.update(w, dt, idle)
    w.projectiles(dt)
  }
  assert.deepEqual(
    [v.x, v.y, v.hp, v.grabbing, p.hp, w.kills, w.drops.length],
    [x, y, 0, false, 120, 0, 0],
  )
  const before = p.x
  p.update(w, dt, { dx: 1, dy: 0 })
  assert.ok(p.x - before > 4)
})
test('Dash phá dây đang bám ngay cả khi lướt ra xa và Beam bắn được cây', () => {
  const w = new World(1, 'Yukine'),
    p = w.player
  const v = plant(p, Math.PI, 78)
  w.vines.push(v)
  p.notes = 1
  p.update(w, dt, { dx: 1, dy: 0, skill: 'Space' })
  assert.equal(v.hp, 0)
  for (let i = 0; i < 15; i++) p.update(w, dt, idle)
  const next = plant(p, 0, 96)
  w.vines.push(next)
  p.update(w, dt, { ...idle, skill: 'K' })
  for (let i = 0; i < 32; i++) p.update(w, dt, idle)
  assert.equal(next.hp, 0)
  assert.equal(p.hp, 100)
})
test('Sun tăng bán kính nổ hút thường, vẫn có thể lướt khỏi lõi sao', () => {
  const w = new World(2, 'Negi')
  Object.assign(w.boss, { sleep: false, cycle: 1, cool: 0 })
  w.boss.update(w, dt)
  assert.equal(w.hazards.find((h) => h.kind === 'blast').r, 230)
})

test('Sun và CometOrb bám đến đúng khung chốt rồi giữ đích trong suốt cú lao', () => {
  for (const [phase, frame] of [
    [1, 90],
    [2, 102],
    [0, 78],
  ]) {
    const w = new World(2, 'Negi'),
      p = w.player
    const e = phase ? w.boss : new EliteEnemy(p.x - 300, p.y, 90, 2)
    Object.assign(e, { phase, sleep: false, cool: 0, x: p.x - 300, y: p.y })
    e.update(w, dt)
    for (let i = 1; i <= 120; i++) {
      p.y++
      e.update(w, dt)
      assert.equal(e.rush.tracking, i < frame)
      assert.equal(e.rush.y, p.y - Math.max(0, i - frame))
    }
    const target = e.rush.y
    p.y += 220
    for (let i = 0; i < 18; i++) e.update(w, dt)
    assert.equal(e.y, target)
    assert.equal(p.hp, 120)
  }
})

test('Chỉ CometOrb vỡ thành năm mảnh cách nhau 72 độ và gây sát thương ngoài vùng nổ', () => {
  for (const elite of [false, true]) {
    const w = new World(2, 'Negi'),
      p = w.player
    const e = elite ? new EliteEnemy(p.x, p.y + 180, 90, 2) : new Enemy(p.x, p.y + 180, 90)
    w.damage(e, 1000)
    w.projectiles(0.93)
    assert.equal(w.hazards[0].kind, 'planet')
    w.projectiles(dt)
    assert.equal(w.hazards.length, elite ? 5 : 0)
    for (const [i, h] of w.hazards.entries()) {
      assert.equal(h.kind, 'shard')
      assert.ok(Math.abs(h.angle + Math.PI / 2 - (i * 2 * Math.PI) / 5) < 1e-6)
    }
    for (let i = 0; i < 60; i++) w.projectiles(dt)
    assert.equal(p.hp, elite ? 108 : 120)
  }
})

test('Tinh thể PyCave chặn đi bộ, Dash, quái, giọt thuốc và đạn điện', () => {
  const x = 2176,
    y = 2356
  assert.ok(crystalBlocks({ x, y, r: 1 }))
  for (const level of [0, 1]) {
    const w = new World(level, 'Negi'),
      p = w.player
    for (const dash of [true, false]) {
      Object.assign(p, { x: x - 100, y, notes: 1, shoot: 5 })
      for (let i = 0; i < 55; i++)
        p.update(w, dt, { dx: 1, dy: 0, skill: dash && !i ? 'Space' : null })
      if (level === 0) assert.equal(p.x, x - 31 - p.r)
      else assert.ok(p.x > x)
    }
    w.shots = [{ x: x - 100, y, angle: 0, power: 1, r: 8, travel: 0 }]
    w.warn('spark', { x: x - 100, y }, 8, 5, 5)
    Object.assign(w.hazards.at(-1), { angle: 0, speed: 810 })
    p.y += 300
    w.projectiles(0.25)
    assert.equal(w.shots.length, level)
    assert.equal(w.hazards.length, level)
    if (!level) {
      const e = new Enemy(x - 58, y, 50)
      p.x = x + 120
      p.y = y
      for (let i = 0; i < 120; i++) {
        e.update(w, dt)
        assert.ok(!crystalBlocks(e))
      }
      w.drop('Love', { x, y })
      assert.ok(!crystalBlocks({ ...w.drops.at(-1), r: 14 }))
      const elite = new EliteEnemy(x - 100, y, 50, 0)
      elite.cool = 0
      elite.update(w, dt)
      assert.equal(w.hazards[0].r, 74)
    }
  }
})

test('Nạp lại từ 20 LP khi tự bắn liên tục, không cần hạ quái', () => {
  const w = new World(
    2,
    'Negi',
    () => {},
    () => 0.5,
  )
  w.spawn = w.fieldTimer = w.eliteSpawn = 999
  w.player.lp = 20
  let shield = false
  let minLp = 20
  let lpAt20s = 0
  for (let i = 0; i < 60 * 60; i++) {
    w.step(dt, idle)
    minLp = Math.min(minLp, w.player.lp)
    if (i === 20 * 60 - 1) lpAt20s = w.player.lp
    if (w.player.lp >= 35) shield = true
  }
  assert.ok(minLp > 1, 'không được cạn LP xuống 1')
  assert.ok(shield, 'phải hồi vượt ngưỡng Khiên 35 LP trong 60s')
  assert.ok(lpAt20s < 40, 'không được tự hồi quá nhanh khi đứng im sau 20s')
  assert.match(manual(3), /6 LP/)
  assert.match(manual(3), /2,6 \/ 4,4 \/ 6,4/)
})

test('Hạ mỗi 5 ác linh hồi thẳng 15 LP và không vượt trần 100 LP', () => {
  const w = new World(0, 'Negi')
  w.player.lp = 40
  for (let i = 1; i <= 4; i++) {
    w.damage(new Enemy(400 + i * 20, 400, 50), 100)
    assert.equal(w.player.lp, 40, `chưa đủ 5 mạng ở lần ${i}`)
  }
  w.damage(new Enemy(500, 400, 50), 100)
  assert.equal(w.kills, 5)
  assert.equal(w.player.lp, 55)
  assert.ok(w.effects.some((f) => f.text === 'Chuỗi 5 · +15 LP'))

  w.player.lp = 92
  for (let i = 1; i <= 5; i++) w.damage(new Enemy(600 + i * 20, 400, 50), 100)
  assert.equal(w.kills, 10)
  assert.equal(w.player.lp, 100)
  assert.ok(w.effects.some((f) => f.text === 'Chuỗi 10 · +8 LP'))
})

test('CometOrb bị hạ khi Sun đổi pha vẫn nổ đúng một lần, kể cả do vỡ khiên', () => {
  for (const shield of [0, 1]) {
    const w = new World(2, 'Negi')
    const e = new EliteEnemy(4700, 4700, 90, 2)
    e.hp = shield ? 110 : 90
    w.enemies.push(e)
    w.boss.sleep = false
    w.player.shield = shield
    w.damage(w.boss, 5000)
    for (let i = 0; i < 144; i++) w.step(dt, idle)
    assert.equal(w.enemies.length, 1)
    assert.deepEqual(w.drops, [])
    assert.equal(w.hazards.length, 1)
    assert.equal(w.hazards[0].shards, true)
    w.projectiles(0.95)
    assert.equal(w.hazards.length, 5)
  }
})

test('Điểm đáp Pycachu sát tinh thể luôn khớp cảnh báo và trong bán kính 470', () => {
  for (let i = 0; i < 72; i++) {
    const w = new World(0, 'Negi'),
      b = w.boss
    const angle = (i * Math.PI) / 36
    w.player.x = center.x + 600 * Math.cos(angle)
    w.player.y = center.y + 600 * Math.sin(angle)
    b.cool = 0
    b.sleep = false
    b.update(w, dt)
    const mark = w.hazards.find((h) => h.kind === 'jump')
    w.projectiles(0.8)
    assert.ok(Math.hypot(b.x - center.x, b.y - center.y) <= 470.0001)
    assert.ok(!crystalBlocks(b))
    assert.ok(Math.hypot(b.x - mark.x, b.y - mark.y) < 0.0001)
  }
})
