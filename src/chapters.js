import { petName } from './rules.js'

const scenes = {
  moDau: [
    ['Stage.jpg', 'Love'],
    ['Stage.jpg', 'Big_Love'],
    ['Bedroom.jpg', 'Love'],
    ['Bedroom.jpg', 'Song'],
    ['PyCave0.png', 'Miku_Shot_Right'],
  ],
  pyCave: [
    ['PyCave0.png', '{pet}_Follow'],
    ['PyCave0.png', 'Pycachu_Sleep0'],
  ],
  grass: [
    ['PyCave1.png', 'Love'],
    ['PyCave1.png', 'Miku_Right'],
    ['Grass.png', 'Diona_Left'],
    ['Grass.png', 'Flower_Right'],
  ],
  space: [
    ['Grass.png', 'Song'],
    ['Grass.png', '{pet}_Follow'],
    ['Space.png', 'Plane_Right'],
    ['Space.png', 'Sun_skill2'],
  ],
  ketThuc: [
    ['Space.png', 'Big_Love'],
    ['Space.png', 'Miku_Left'],
    ['Bedroom.jpg', '{pet}_Follow'],
    ['Bedroom.jpg', 'Love'],
    ['Stage.jpg', 'Miku_Right'],
    ['Miku_Stage.jpg', null],
  ],
  liveshow: [
    ['Stage.jpg', 'Love'],
    ['Miku_Stage.jpg', null],
    ['Stage.jpg', 'Big_Love'],
    ['Miku_Stage.jpg', null],
  ],
}

export const liveChapter = Object.keys(scenes).indexOf('liveshow')
export const chapters = Object.keys(scenes).map((key) => scenes[key])

function safeText(text, pet) {
  return String(text ?? '')
    .replaceAll('{pet}', petName(pet))
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const stripExt = (name) => name.replace(/\.(png|jpg|webp)$/i, '')

export function storyScene(chapter, frame, pet) {
  const key = Object.keys(scenes)[chapter]
  const line = globalThis.CURE_DIALOGUE?.[key]?.[frame]
  const [bg, sprite] = scenes[key][frame].map((s) => s?.replaceAll('{pet}', pet))
  const speaker = safeText(line?.nguoiNoi ?? '…', pet)
  const text = safeText(line?.loi ?? 'Thiếu lời thoại. Kiểm tra tệp loi-thoai.js.', pet)
  const map = bg.endsWith('.png')
  const bgKey = stripExt(bg)
  return `<div class="memory ${map ? 'land' : ''}" data-bg="${bgKey}">
    <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" ${sprite ? `data-sprite="${sprite}"` : `data-bg="${bgKey}"`} class="${sprite ? 'cast' : 'still'}" alt="">
  </div>
  <div class="lines"><h2>${speaker}</h2><p>${text}</p></div>`
}
