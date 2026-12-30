// Draw on small integer grids and let the browser scale by nearest neighbour.
const alphabet = {
  M: ['1000001', '1100011', '1110111', '1011101', '1001001', '1000001', '1000001'],
  A: ['01110', '11011', '11011', '11111', '11011', '11011', '11011'],
  G: ['01111', '11000', '11000', '11011', '11001', '11001', '01111'],
  I: ['1111', '0110', '0110', '0110', '0110', '0110', '1111'],
  C: ['01111', '11000', '11000', '11000', '11000', '11000', '01111'],
  K: ['11011', '11011', '11110', '11100', '11110', '11011', '11011'],
  L: ['11000', '11000', '11000', '11000', '11000', '11000', '11111'],
  U: ['11011', '11011', '11011', '11011', '11011', '11011', '01110'],
  R: ['11110', '11011', '11011', '11110', '11110', '11011', '11011'],
  E: ['11111', '11000', '11000', '11110', '11000', '11000', '11111'],
}
function logo(c, theme) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  const word = (str, y, palette, scale) => {
    const width = [...str].reduce((n, s) => n + alphabet[s][0].length + 1, -1)
    const blocks = []
    let start = Math.floor((170 - width * scale) / 2)
    for (const ch of str) {
      alphabet[ch].forEach((line, row) =>
        [...line].forEach((v, i) => {
          if (v === '1')
            blocks.push([start + i * scale + Math.floor((7 - row) / 3), y + row * scale, row])
        }),
      )
      start += (alphabet[ch][0].length + 1) * scale
    }
    for (const [margin, dy, color] of [
      [3, 3, '#100f30'],
      [3, 0, '#120e35'],
      [2, 0, '#eeeaff'],
      [1, 1, '#311959'],
      [1, 0, '#311959'],
      [0, 0, null],
    ]) {
      for (const [x, y, row] of blocks) {
        c.fillStyle = color || palette[row]
        c.fillRect(x - margin, y + dy - margin, scale + margin * 2, scale + margin * 2)
      }
    }
  }
  word(
    'MAGICAL',
    4,
    ['#ffffff', '#dfffff', '#adfbff', '#70f6fa', '#41cfea', '#38b4e7', '#6b91ff'],
    3,
  )
  word(
    'CURE',
    31,
    theme === 'forest'
      ? ['#fff8dc', '#fbffcb', '#cefdb5', '#9ff7af', '#75dda7', '#52cfa1', '#28a692']
      : theme === 'space'
        ? ['#f8f5ff', '#e9dfff', '#dabaff', '#c89aff', '#b07fed', '#9967ed', '#8651da']
        : ['#fff3e5', '#ffd4e3', '#ffafdb', '#ff95cd', '#ff6fab', '#fb5497', '#e4479a'],
    4,
  )
  // Winged cartouche, drawn on the same grid as the main wordmark.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const w = 29 - i * 6,
        x = sign < 0 ? 45 - w : 125
      c.fillStyle = '#181433'
      c.fillRect(x - 2, 67 + i * 5, w + 4, 8)
      c.fillStyle = i === 0 ? '#ffffed' : i === 1 ? '#fff3c3' : '#ffbe8d'
      c.fillRect(x, 69 + i * 5, w, 3)
    }
  }
  c.fillStyle = '#181433'
  c.fillRect(44, 65, 82, 23)
  c.fillStyle = '#ffeab5'
  c.fillRect(46, 66, 78, 19)
  c.fillStyle = '#2c1c4a'
  c.fillRect(47, 67, 76, 17)
  let x = 48
  for (const ch of 'REMAKE') {
    alphabet[ch].forEach((line, row) =>
      [...line].forEach((v, col) => {
        if (v === '1') {
          c.fillStyle = row > 4 ? '#ffcb91' : '#fff6d2'
          c.fillRect(x + 2 * col, 69 + row * 2, 2, 2)
        }
      }),
    )
    x += 2 * (alphabet[ch][0].length + 1)
  }
  for (const x of [21, 146]) {
    c.fillStyle = '#ffc558'
    c.fillRect(x - 7, 42, 15, 3)
    c.fillRect(x - 1, 36, 3, 15)
    c.fillStyle = '#fffadf'
    c.fillRect(x - 3, 40, 7, 7)
  }
}
export function paintTitle() {
  const theme = document.documentElement.dataset.theme || 'dream'
  const canvas = document.querySelector('#sky')
  if (canvas.dataset.scene === theme) return
  canvas.dataset.scene = theme
  document.querySelector('#chapterName').textContent =
    theme === 'forest' ? 'Rừng nguyên sơ' : theme === 'space' ? 'Vũ trụ' : 'Giấc mơ'
  logo(document.querySelector('#logo').getContext('2d'), theme)
  drawBackdrop(canvas.getContext('2d'), theme)
  // Reuse the clean scene in story panels. The combat maps include rough
  // navigation geometry that would dominate the small cutscene crop.
  document
    .querySelector('#panel')
    .style.setProperty('--story-sky', 'url("' + canvas.toDataURL() + '")')
}

function drawBackdrop(c, theme) {
  let seed = 39
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h))
  }
  if (theme === 'forest') return drawForest(c, rect, rand)
  if (theme === 'space') return drawSpace(c, rect, rand)
  const colors = [
    '#111331',
    '#181a46',
    '#25215a',
    '#342675',
    '#482e90',
    '#6041a3',
    '#8255b3',
    '#b76cc5',
    '#e68ac2',
    '#ffb6bd',
  ]
  for (let y = 0; y < 212; y++) {
    const row = y / 21.2,
      i = Math.floor(row)
    rect(0, y, 480, 1, colors[i])
    if (i < 9 && row - i > 0.65)
      for (let x = y % 2; x < 480; x += 2) rect(x, y, 1, 1, colors[i + 1])
  }
  for (let i = 0; i < 350; i++) {
    const x = rand() * 480,
      y = rand() * 182
    rect(x, y, 1, 1, i % 3 ? '#aaa1ef' : '#fff8d2')
    if (i % 15 === 0) {
      rect(x - 1, y, 3, 1, '#ffdaff')
      rect(x, y - 2, 1, 5, '#fff4da')
      rect(x, y, 1, 1, 'white')
    }
  }
  for (let y = -65; y <= 65; y++)
    for (let x = -65; x <= 65; x++) {
      const r = x * x + y * y
      if (r > 4225) continue
      if (r < 3721) {
        const base = y < 0 ? '#ffedcf' : y < 32 ? '#ffe4c9' : '#ffc9c1'
        rect(356 + x, 115 + y, 1, 1, r > 3440 ? '#fff8d9' : base)
      } else if ((x + y) % 2 === 0) rect(356 + x, 115 + y, 1, 1, '#ffced4aa')
    }
  for (let i = 0; i < 25; i++) {
    const x = rand() * 550 - 35,
      y = 69 + rand() * 117
    const color = y < 130 ? '#7959b9' : '#b565ba'
    const w = 13 + rand() * 47
    for (let j = 0; j < 6; j++) {
      const u = x + rand() * w,
        h = 2 + rand() * 8
      rect(u, y - h, 11, h + 1, color)
      rect(u + 2, y - h - 1, 7, 1, '#ef99cc')
    }
    rect(x - 7, y, w + 18, 2, color)
    rect(x + 4, y + 5, w / 2, 1, '#ef99cc')
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < 480;) {
      const w = 6 + Math.floor(rand() * 11),
        h = 10 + rand() * 38
      const roof = 209 - h + layer * 7
      const base = ['#69449d', '#433179', '#242051'][layer]
      rect(x, roof, w, 211 - roof, base)
      if (rand() < 0.38) {
        rect(x + 2, roof - 3, w - 5, 4, base)
        rect(x + 4, roof - 12, 1, 13, base)
        rect(x + 4, roof - 12, 1, 1, '#ff85b7')
      }
      for (let y = roof + 2; y < 207; y += 4)
        for (let j = x + 1; j < x + w - 2; j += 4) {
          if (rand() < 0.37) rect(j, y, 2, 1, rand() < 0.65 ? '#ffbbce' : '#7ed8fc')
        }
      x += w + Math.floor(rand() * 3)
    }
  }
  rect(0, 210, 480, 60, '#151742')
  for (let i = 0; i < 970; i++) {
    const x = rand() * 480,
      y = rand() * 60
    rect(
      x,
      y + 210,
      rand() * 13,
      1,
      Math.abs(x - 350) < rand() * 65 && rand() < 0.67 ? '#f797cf' : '#47408b',
    )
  }
  for (let i = 0; i < 65; i++) rect(rand() * 480, 211 + rand() * 10, 2 + rand() * 4, 1, '#6fcdff')
  rect(0, 250, 480, 20, '#0d1030')
  for (let x = 0; x < 480; x += 32) rect(x, 225, 3, 28, '#101333')
  rect(0, 226, 480, 3, '#17163b')
  rect(0, 225, 480, 1, '#737bbd')
  rect(0, 250, 480, 2, '#65539c')
  for (let x = 0; x < 480; x += 24) rect(x, 253, 22, 2, '#2b2353')
}
function sky(c, colors) {
  const gradient = c.createLinearGradient(0, 0, 0, 270)
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  c.fillStyle = gradient
  c.fillRect(0, 0, 480, 270)
}

function drawForest(c, rect, rand) {
  sky(c, ['#0a2137', '#206065', '#6fc993', '#f8eb98', '#23636c'])
  // Sunlight between the leaves, layered behind the trunks.
  const glow = c.createRadialGradient(348, 113, 10, 348, 113, 142)
  glow.addColorStop(0, '#fffcd2')
  glow.addColorStop(1, '#b4ea8300')
  c.fillStyle = glow
  c.fillRect(195, 0, 285, 269)
  function leaves(x, y, size, shade, light) {
    for (let i = 0; i < 16; i++) {
      const dx = rand() - 0.5
      const u = x + dx * size,
        v = y + (rand() - 0.4) * size * 0.4 + dx * dx * size * 0.7
      const w = size * (0.22 + rand() * 0.2)
      rect(u - w / 2, v, w, w * 0.42, shade)
      rect(u - w / 3, v - 3, w * 0.66, 5, shade)
      rect(u - w / 3, v - 3, w * 0.48, 1, light)
    }
  }
  const trees = [
    ['#579e8266', '#a6d584'],
    ['#215962', '#65b490'],
    ['#133d4b', '#318267'],
    ['#091e36', '#23554c'],
  ]
  for (let layer = 0; layer < trees.length; layer++) {
    const [shade, light] = trees[layer]
    for (let x = -10; x < 510; x += 10 + layer * 10 + rand() * 25) {
      if (Math.abs(350 - x) < 50 + layer * 16 && layer > 0) continue
      const foot = 178 + layer * 20 + rand() * 12
      const width = 3 + layer * layer * 2 + rand() * 7
      let dx = x
      for (let y = 0; y < foot; y += 6) {
        dx += rand() - 0.46
        const w = width * (1 + Math.max(0, 1 - (foot - y) / 38))
        rect(dx - w / 2, y, w, 6, shade)
        rect(dx + w / 2 - 1, y, 1, 6, light)
        if (rand() < 0.24) rect(dx + w / 2 - 3, y, 1, 8, light)
      }
      leaves(x, foot - 5, 25 + 16 * layer, shade, light)
      for (const side of [-1, 1]) {
        const y = rand() * 68
        for (let s = 0; s < 12; s++)
          rect(x + side * s * 3, y + 30 - s * 2, width * 0.5 + 4, 6, shade)
        leaves(x + side * 32, y, 58, shade, light)
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = rand() * 520 + 40,
      w = rand() * 25
    for (let y = 0; y < 195; y++) rect(x - y * 0.48, y, w, 1, '#ffffb314')
  }
  for (let i = 0; i < 83; i++) {
    const x = rand() * 500 - 10
    leaves(x, rand() * 20 - 10, 54, '#0d2a38', '#24584d')
    if (i % 3 === 0) {
      const h = 24 + rand() * 64
      rect(x, 12, 1, h, '#174445')
      for (let y = 20; y < h + 10; y += 8) rect(x - (y % 16 === 4 ? 3 : 0), y, 4, 3, '#356954')
    }
  }
  for (let x = 0; x < 480; x += 2) {
    const y = 230 + Math.sin(x * 0.033) * 7 + rand() * 4
    rect(x, y, 2, 65, '#0b2233')
    rect(x, y, 2, 3, '#489563')
    rect(x, y + 4, 2, 6, '#216052')
    if (rand() < 0.55) rect(x, y - rand() * 7, 1, 8, '#78bf68')
    if (rand() < 0.12) rect(x, y - 7, 3, 3, '#ffb9c2')
  }
  for (let i = 0; i < 155; i++) {
    const x = rand() * 480,
      y = rand() * 267
    rect(x - 2, y - 2, 5, 5, '#f9ff782e')
    rect(x, y, 1, 1, '#ffffb7')
  }
}

function drawSpace(c, rect, rand) {
  sky(c, ['#090d2b', '#24215d', '#503381', '#221b55', '#0c0b2e'])
  for (let i = 0; i < 70; i++) {
    const x = rand() * 570,
      y = 245 - x * 0.46 + rand() * 90 - 45
    const g = c.createRadialGradient(x, y, 0, x, y, 62)
    g.addColorStop(0, i % 2 ? '#7183ff30' : '#d353d829')
    g.addColorStop(1, '#996bdf00')
    c.fillStyle = g
    c.fillRect(x - 62, y - 62, 124, 124)
  }
  for (let i = 0; i < 535; i++) {
    const x = rand() * 480,
      y = rand() * 260
    rect(x, y, 1, 1, i % 3 ? '#aeabe5' : '#fff7e7')
    if (i % 19 === 0) {
      rect(x - 2, y, 5, 1, '#a6dfff')
      rect(x, y - 3, 1, 7, '#fdf6ff')
    }
  }
  c.save()
  c.translate(351, 114)
  c.rotate(-0.31)
  function rings(offset) {
    for (const [r, width, color] of [
      [127, 1, '#ecc6ff'],
      [120, 2, '#ef94fc'],
      [111, 5, '#aa7eff'],
      [103, 2, '#f6bee4'],
      [96, 8, '#ffc3d6'],
      [87, 2, '#fffacd'],
    ]) {
      c.strokeStyle = color
      c.lineWidth = width
      c.beginPath()
      c.ellipse(0, 0, r, r * 0.26, 0, offset, offset + Math.PI)
      c.stroke()
    }
  }
  rings(Math.PI)
  const sphere = c.createRadialGradient(22, -43, 13, 14, -33, 96)
  const bands = ['#e5eeff', '#9cbbff', '#808cf5', '#584dbc', '#383187', '#271e64']
  bands.forEach((s, i) => sphere.addColorStop(i / 5, s))
  c.beginPath()
  c.arc(0, 0, 68, 0, 2 * Math.PI)
  c.fillStyle = sphere
  c.fill()
  c.strokeStyle = '#aab9ff'
  c.lineWidth = 2
  c.stroke()
  c.save()
  c.clip()
  for (let i = 0; i < 43; i++) {
    c.beginPath()
    c.ellipse(0, rand() * 166 - 110, 100, 26, 0, 0, Math.PI)
    c.lineWidth = 1 + rand() * 4
    c.strokeStyle = i % 2 ? '#dac6ff29' : '#31135620'
    c.stroke()
  }
  c.restore()
  rings(0)
  c.restore()
  for (let i = 0; i < 3; i++) {
    const x = [64, 230, 454][i],
      y = [69, 35, 170][i]
    for (let n = 0; n < 45; n++) rect(x + n, y - n * 0.48, 2, 1, '#97b2ed')
    rect(x - 1, y, 3, 2, 'white')
  }
  for (let x = 0; x < 480; x++) {
    const y =
      229 +
      Math.sin(0.063 * x) * 8 +
      Math.sin(0.014 * x) * 19 +
      Math.sin(0.132 * x) * 3 +
      rand() * 2
    rect(x, y, 1, 63, '#181438')
    rect(x, y, 1, 2, '#a37ee1')
    rect(x, y + 2, 1, 5 + rand() * 6, '#372660')
  }
}
