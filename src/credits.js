import { petName } from './rules.js'

// Only credit people or works identified in the supplied project.
export function credits(pet) {
  const roles = [
    ['Kỷ niệm', 'Happy Birthday Hatsune Miku 17th (2024)'],
    ['Bản gốc trò chơi', 'Magical Cure'],
    ['Ý tưởng & Cảm hứng', 'M@GICAL☆CURE! LOVE ♥ SHOT!', 'SAWTOWNE feat. Hatsune Miku'],
    ['Phục dựng bản web tại', '39Archive'],
    ['Khôi phục logic & hệ thống', 'Codex (Astra 6.3)'],
    ['Đồ họa & Asset mới', 'Gemini Neon + Nano Banana 3'],
    ['Trong vai y tá của những giấc mơ', 'Hatsune Miku'],
    ['Bạn đồng hành của đêm nay', petName(pet)],
    ['Giấc mơ · PyCave', 'Pycachu', 'Bóng ma · VoltWisp'],
    ['Rừng nguyên sơ · Grass', 'Diona', 'Hoa gai · BrambleBloom'],
    ['Vũ trụ · Space', 'Sun', 'Hành tinh · CometOrb'],
    ...(LOCAL_MEDIA
      ? [
          [
            'Nhạc chủ đề & Phim mở màn',
            'MagicalCure · Magical Cure OP',
            'M@GICAL☆CURE! LOVE ♥ SHOT! · SAWTOWNE',
          ],
          ['Nhạc nền · Giấc mơ (PyCave)', 'MarshMery · VoltTackle'],
          ['Nhạc nền · Rừng nguyên sơ (Grass)', 'HirariHirari · Neeneenee'],
          ['Nhạc nền · Vũ trụ (Space)', 'Tsugihagi · ElectricAngle'],
        ]
      : []),
    ['Kiểu chữ', 'Commissioner', 'The Commissioner Project Authors'],
    ['Tại hàng ghế số 39', 'Bạn'],
    ['Lời cảm ơn', 'Gửi người đã giữ nốt cuối thêm một nhịp.', 'Hẹn gặp cậu ở đêm diễn sau!'],
  ]
  return (
    '<div class="roll-window" tabindex="0" role="region" aria-label="Danh sách ghi công"><div class="roll"><h2>Magical_Cure_Remake</h2>' +
    roles
      .map(
        ([role, name, extra]) =>
          '<section><p>' +
          role +
          '</p><strong>' +
          name +
          '</strong>' +
          (extra ? '<small>' + extra + '</small>' : '') +
          '</section>',
      )
      .join('') +
    '<div class="last-note" aria-hidden="true">♪　♡　♫</div></div></div>'
  )
}

export function startRoll(reduced, onFinish) {
  const windowEl = document.querySelector('.roll-window')
  const list = windowEl.firstElementChild
  if (reduced) {
    windowEl.classList.add('still')
    return
  }
  // The track includes its own lead-in so resizes keep the scroll fraction.
  const animation = list.animate(
    [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }],
    {
      duration: Math.max(26000, (list.offsetHeight / 52) * 1000),
      easing: 'linear',
      fill: 'forwards',
    },
  )
  animation.onfinish = onFinish
  return animation
}
