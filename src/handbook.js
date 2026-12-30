import { heartLP, killBonusEvery, killBonusLP, levels, pets, petName } from './rules.js'
const pages = [
  [
    'Bắt đầu hành trình',
    [
      'Miku_Right',
      'Giải cứu ba giấc mơ',
      'Cùng Miku thu hồi ba nốt nhạc bị đánh cắp. Chọn một bạn đồng hành trước khi vào trận.',
    ],
    [
      'Ghost_Left',
      'Giữ nhịp',
      'Né quái, gom tim và để dành một nốt để lướt. Vòng đỏ báo khu vực sắp bị tấn công.',
    ],
    [
      'Pycachu_Left',
      'Đối đầu boss',
      'Khi bản nhạc kết thúc, boss thức dậy ở tâm bản đồ. Theo mũi tên hồng để tìm và đánh bại nó.',
    ],
  ],
  [
    'Di chuyển và ngắm',
    [
      'Miku_Run_Left1',
      '[W] [A] [S] [D] Di chuyển',
      'Hoặc dùng [←] [↑] [↓] [→] hay cần ảo trên điện thoại. Giữ hai phím cùng lúc để đi chéo.',
    ],
    [
      'Miku_Shot_Right',
      'Bơm thuốc tự động · 50 ATK',
      'Miku bơm một giọt theo hướng ngắm mỗi 0,5 giây, tốn 1 LP (luôn giữ tối thiểu 1 LP). Đứng yên vẫn tiếp tục bắn.',
    ],
    [
      'Miku_Left',
      '[P] Tạm dừng · [O] Tiếp tục',
      'Dùng [Esc] để dừng hoặc tiếp tục. Trên điện thoại, chạm nút tạm dừng để mở sổ tay.',
    ],
  ],
  [
    'Vật phẩm trên đường',
    [
      'CuteBandage',
      'Băng gạc · +20 HP',
      'Xuất hiện mỗi 10 giây (rút ngắn còn 6 giây khi HP ≤ 40). Nhặt trước khi HP về 0 để tiếp tục giấc mơ.',
    ],
    [
      'Love',
      `Trái tim · +${heartLP} LP`,
      `Tim hỗ trợ xuất hiện mỗi 2,6 / 4,4 / 6,4 giây tùy mức LP. Hạ mỗi ${killBonusEvery} ác linh hồi thẳng +${killBonusLP} LP; boss thức dậy sẽ nạp đầy xi lanh.`,
    ],
    [
      'Song',
      'Nốt nhạc · Tối đa 5',
      'Mỗi lần lướt dùng một nốt. Có thể lướt ngay cả khi hết LP.',
    ],
  ],
  [
    'Khiên và Beam',
    [
      'Barrier',
      '[J] Khiên · 35 LP',
      'Tạo 3 lớp khiên, cộng dồn tối đa 5 lớp. Lớp cuối vỡ gây 35 sát thương xung quanh. Hồi sau 6 giây.',
    ],
    [
      'Miku_Shot_Left',
      '[K] Beam · 80 LP',
      'Bơm tia xuyên mục tiêu trong 1,5 giây, gồm 15 nhịp (30% ATK mỗi 0,1 giây). Hồi sau 12 giây.',
    ],
    [
      'Big_Love',
      'Vừa bắn vừa né',
      'Nhấn [K] khi đang hướng về mục tiêu. Beam giữ hướng ban đầu, cậu có thể bước ngang ở 65% tốc độ để né đạn.',
    ],
  ],
  [
    'Lướt và thoát hiểm',
    [
      'Miku_Run_Right1',
      '[Space] Dash · 1 nốt',
      'Lướt 232 px với 0,26 giây bất tử, hồi sau 0,28 giây. Đứng yên sẽ lướt theo hướng đang ngắm; lướt sẽ ngắt Beam.',
    ],
    [
      'Song',
      'Nhịp xuất hiện',
      'Cứ 15 giây có một nốt gần Miku. Mang theo Note rút ngắn còn 13 giây. Khi đủ 5 nốt, dùng một nốt mới bắt đầu đếm lại.',
    ],
    [
      'Flower_Right',
      'Thoát dây leo · 74 HP',
      'Cây ở Grass quấn chân giảm tốc độ còn 40%. Dừng lại để tự bắn gốc hoặc nhấn [Space] để phá dây ngay.',
    ],
  ],
  [
    'Bạn đồng hành',
    ...Object.entries(pets).map(([name, p]) => [name + '_Follow', petName(name), p.effect + '.']),
  ],
  ...levels.map((l, i) => [
    l.name + ' · ' + l.boss + ' · ' + l.bossHp + ' HP',
    [
      l.mob + '_Right',
      ['Bóng ma', 'Hoa gai', 'Hành tinh'][i] + ' · ' + l.hp + ' HP / ' + l.atk + ' ATK',
      [
        'Dẫn bóng ma vòng qua tinh thể để cắt đuôi. Tinh thể chặn cả Dash và giọt thuốc. Beam xuyên được.',
        'Áp sát theo đường ngắn nhất. Mỗi phát bắn trúng hoa có thể phản lại 2 sát thương.',
        'Đuổi theo Miku. Khi bị hạ, lõi nứt vỡ rồi phát nổ tại chỗ. Bước ra ngoài vòng đỏ trước khi nhặt tim.',
      ][i],
    ],
    [
      l.mob + '_Elite',
      ['VoltWisp', 'BrambleBloom', 'CometOrb'][i] +
        ' · Tinh anh · ' +
        Math.round(l.hp * 2.2) +
        ' HP / ' +
        Math.ceil(l.atk * 1.5) +
        ' ATK',
      [
        'Vòng sét rộng hiện ngay dưới chân cậu. Khi yếu máu sẽ Quá tải (+25% tốc độ, -25% hồi chiêu); hạ gục nhận +15 LP và giảm 2 giây hồi chiêu J/K.',
        'Hoa đỏ bắn một chùm tám gai tỏa tròn. Khi yếu máu sẽ Quá tải (+25% tốc độ, -25% hồi chiêu); hạ gục nhận +15 LP và giảm 2 giây hồi chiêu J/K.',
        'Lao ở cự ly gần, chốt hướng trước 0,7 giây và nổ thành 5 mảnh (12 sát thương/mảnh). Khi yếu máu sẽ Quá tải; hạ gục nhận +15 LP và giảm 2 giây hồi chiêu J/K.',
      ][i],
    ],
    [
      l.boss + '_skill1',
      l.boss + ' · ' + l.power + ' ATK',
      [
        'Giữ tầm trung Hit & Run quanh tinh thể: đừng áp sát (dính vòng tĩnh điện) cũng đừng chạy quá xa (dính sét đón đầu).',
        'Diona cắm rễ giữa rừng và gieo hạt đón đường chạy. Quan sát khi nó tụ sáng để ngắt chiêu và đổi góc bắn liên tục.',
        'Sun ngắm khắp bản đồ trong 2 giây. Chờ thanh đỏ hiện “Đã chốt” rồi bật Khiên hoặc Dash ngang tránh nổ đích.',
      ][i],
    ],
  ]),
]
export const pageCount = pages.length
const topics = [
  [1, 'Nhập môn'],
  [4, 'Kỹ năng'],
  [6, 'Bạn đồng hành'],
  [7, 'Quái và boss'],
]
const keys = (text) => text.replace(/\[([A-Za-z←↑↓→]+)\]/g, '<kbd>$1</kbd>')
export function manual(page) {
  const [title, ...rows] = pages[page - 1]
  const tabs = topics
    .map(([n, label], i) => {
      const current = page >= n && page < (topics[i + 1]?.[0] ?? pageCount + 1)
      return (
        '<button data-do="topic" data-page="' +
        n +
        '" ' +
        (current ? 'aria-current="true"' : '') +
        '>' +
        label +
        '</button>'
      )
    })
    .join('')
  return (
    '<div class="topics" role="group" aria-label="Chủ đề">' +
    tabs +
    '</div>' +
    '<header class="folio"><h2>' +
    keys(title) +
    '</h2><span>' +
    String(page).padStart(2, '0') +
    ' / ' +
    String(pageCount).padStart(2, '0') +
    '</span></header>' +
    '<div class="entries">' +
    rows
      .map(
        ([icon, name, text]) =>
          '<article><img alt="" ' +
          (icon.endsWith('_Elite') ? 'data-elite' : '') +
          ' src="images/' +
          icon.replace('_Elite', '_Left') +
          '.png"><div><strong>' +
          keys(name) +
          '</strong><p>' +
          keys(text) +
          '</p></div></article>',
      )
      .join('') +
    '</div>'
  )
}
