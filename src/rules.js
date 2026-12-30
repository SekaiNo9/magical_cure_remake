export const levels = [
  {
    name: 'PyCave',
    mob: 'Ghost',
    hp: 65,
    atk: 4,
    speed: 88,
    duration: 214.529161,
    bossMusic: 'VoltTackle',
    boss: 'Pycachu',
    bossHp: 500,
    power: 20,
    music: 'MarshMery',
    tip: 'Hit & Run ở tầm trung: đừng áp sát cũng đừng chạy quá xa. Nấp sau tinh thể để chặn đạn điện.',
  },
  {
    name: 'Grass',
    mob: 'Flower',
    hp: 90,
    atk: 6,
    speed: 96,
    duration: 208.166893,
    bossMusic: 'Neeneenee',
    boss: 'Diona',
    bossHp: 560,
    power: 30,
    music: 'HirariHirari',
    tip: 'Ngắt chiêu khi Diona tụ lực và đổi góc bắn liên tục quanh dây leo. Lướt để phá dây ngay.',
  },
  {
    name: 'Space',
    mob: 'Plane',
    hp: 115,
    atk: 8,
    speed: 112,
    duration: 251.05415,
    bossMusic: 'ElectricAngle',
    boss: 'Sun',
    bossHp: 600,
    power: 30,
    music: 'Tsugihagi',
    tip: 'Chạy né liên tục, bật Khiên và Dash đúng lúc để sống sót. Khi sao chổi vỡ, né vào khe giữa năm tia sáng.',
  },
]
export const shotPeriod = 0.5
export const notePeriod = 0.3
export const attack = 50
export const petName = (pet) => (pet === 'Yukine' ? 'Yukino' : pet)
export const skills = {
  J: { name: 'Khiên', lp: 35, delay: 6 },
  K: { name: 'Beam', lp: 80, delay: 12 },
  Space: { name: 'Dash', lp: 0, delay: 0.28 },
}
export const heartLP = 6
export const killBonusEvery = 5
export const killBonusLP = 15
export const supplyDelay = (lp) => (lp < 35 ? 2.6 : lp < 80 ? 4.4 : 6.4)
export const noteLimit = 5
export const noteDelay = (pet) => (pet === 'Note' ? 13 : 15)
export const dashDuration = 0.18
export const dashDistance = 232
export const collapseRadius = 209
export const collapseDuration = 2.4
export const countdown = (seconds) =>
  (Math.ceil(seconds * 10 - 1e-8) / 10).toFixed(1).replace('.', ',')
export const pets = {
  Negi: {
    period: 8,
    effect: '+20 HP tối đa. Mỗi 8 giây hồi 5 HP cộng 10% máu đã mất, làm tròn xuống',
  },
  Yukine: {
    period: 25,
    effect: 'Thêm 1 khiên mỗi 25 giây. Đánh trúng làm chậm mục tiêu 20% trong 2 giây',
  },
  Note: {
    period: 20,
    effect:
      'Nốt xuất hiện mỗi 13 giây. Mỗi 20 giây, tăng 20% sát thương và bắn mỗi 0,3 giây trong 5 giây',
  },
}
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
export const heading = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
export function move(actor, angle, length) {
  actor.x += Math.cos(angle) * length
  actor.y += Math.sin(angle) * length
}
export const SIZE = 5000
export const center = { x: SIZE / 2, y: SIZE / 2 }
export function confine(actor) {
  actor.x = clamp(actor.x, actor.r, SIZE - actor.r)
  actor.y = clamp(actor.y, actor.r, SIZE - actor.r)
}
export function cameraFor(player, width = 1200) {
  return {
    x: Math.round(clamp(player.x - width / 2, 0, SIZE - width)),
    y: Math.round(clamp(player.y - 343, -73, SIZE - 614)),
  }
}
export function tick(actor, dt, keys) {
  for (const key of keys) actor[key] = actor[key] <= dt + 1e-8 ? 0 : actor[key] - dt
}
