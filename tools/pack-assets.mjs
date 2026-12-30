// Packs all game assets into self-contained MCPK + gzip bundles inside assets/packs/
// so magical-cure stays compact (< 30 MB total, every file <= 3 MB) and git-friendly.
//
// Usage:
//   node tools/pack-assets.mjs                       # packs everything available
//   node tools/pack-assets.mjs --only=scenes,audio   # pack selected targets
//   node tools/pack-assets.mjs --only=intro
//   node tools/pack-assets.mjs --only=sprites
//
// Required env vars (depending on selected targets):
//   CURE_ASSETS  path to original game _internal folder (for scenes, audio, intro)
//   SPRITE_WORK  path to sliced sprite PNG folders containing miku/, bosses/, mobs/ (for sprites)
//   FFMPEG_PATH  optional path to ffmpeg binary (auto-detects PATH or Python imageio_ffmpeg)

import sharp from 'sharp'
import { gzipSync } from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { levels } from '../src/rules.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const packsDir = path.join(root, 'assets', 'packs')
const audioDir = path.join(packsDir, 'audio')
const tmpDir = path.join(tmpdir(), 'magical-cure-pack-tmp')
const source = process.env.CURE_ASSETS || ''
const spriteWork = process.env.SPRITE_WORK || ''

const onlyArg = process.argv.find((a) => a.startsWith('--only='))
const targets = new Set(
  onlyArg ? onlyArg.slice(7).split(',').map((s) => s.trim()) : ['sprites', 'scenes', 'audio', 'intro'],
)

function findFfmpeg() {
  if (process.env.FFMPEG_PATH && existsSync(process.env.FFMPEG_PATH)) return process.env.FFMPEG_PATH
  const which = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' })
  if (which.status === 0) return 'ffmpeg'
  const py = spawnSync(
    'python',
    ['-c', 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],
    { encoding: 'utf8' },
  )
  const exe = py.stdout?.trim()
  if (exe && existsSync(exe)) return exe
  throw new Error('FFmpeg not found. Set FFMPEG_PATH env var or install imageio_ffmpeg.')
}

function buildMcpkGzip(entries) {
  // entries: [{ name, mime, data: Buffer }]
  let offset = 0
  const manifest = entries.map((e) => {
    const rec = { name: e.name, mime: e.mime, offset, length: e.data.length }
    offset += e.data.length
    return rec
  })
  const manifestBuf = Buffer.from(JSON.stringify(manifest), 'utf8')
  const header = Buffer.alloc(8)
  header.write('MCPK', 0, 'ascii')
  header.writeUInt32LE(manifestBuf.length, 4)
  const raw = Buffer.concat([header, manifestBuf, ...entries.map((e) => e.data)])
  return { raw, gz: gzipSync(raw, { level: 9 }) }
}

async function packSprites() {
  if (!spriteWork) {
    throw new Error('Set SPRITE_WORK env var to folder containing miku/, bosses/, mobs/ PNGs.')
  }
  const entries = []
  const groups = ['miku', 'bosses', 'mobs']
  for (const group of groups) {
    const dir = path.join(spriteWork, group)
    if (!existsSync(dir)) {
      console.warn(`[sprites] skipping missing folder: ${dir}`)
      continue
    }
    const files = (await readdir(dir)).filter((f) => f.endsWith('.png')).sort()
    for (const file of files) {
      const name = file.slice(0, -4)
      const data = await sharp(path.join(dir, file))
        .webp({ lossless: true, effort: 6 })
        .toBuffer()
      entries.push({ name, mime: 'image/webp', data })
    }
  }
  if (!entries.length) throw new Error('No sprites found to pack in ' + spriteWork)
  const { raw, gz } = buildMcpkGzip(entries)
  await mkdir(packsDir, { recursive: true })
  const out = path.join(packsDir, 'sprites.pak.gz')
  await writeFile(out, gz)
  console.log(
    `[sprites] ${entries.length} WebP sprites -> raw ${(raw.length / 1024).toFixed(1)} KB, gzip ${(gz.length / 1024).toFixed(1)} KB`,
  )
}

async function packScenes() {
  if (!source) {
    throw new Error('Set CURE_ASSETS env var to the original game _internal folder.')
  }
  const imgDir = path.join(source, 'images')
  if (!existsSync(imgDir)) throw new Error('Missing images dir: ' + imgDir)
  const entries = []
  for (const name of ['PyCave0', 'PyCave1', 'Grass', 'Space']) {
    const file = path.join(imgDir, name + '.png')
    const data = await sharp(file)
      .resize(2500, 2500, { kernel: 'nearest' })
      .webp({ lossless: true, effort: 6 })
      .toBuffer()
    entries.push({ name, mime: 'image/webp', data })
    console.log(`  scene ${name}: ${(data.length / 1024).toFixed(1)} KB`)
  }
  for (const name of ['Stage', 'Miku_Stage', 'Bedroom']) {
    const file = path.join(imgDir, name + '.jpg')
    const data = await sharp(file).webp({ quality: 82, effort: 6 }).toBuffer()
    entries.push({ name, mime: 'image/webp', data })
    console.log(`  story ${name}: ${(data.length / 1024).toFixed(1)} KB`)
  }
  const { raw, gz } = buildMcpkGzip(entries)
  await mkdir(packsDir, { recursive: true })
  await writeFile(path.join(packsDir, 'scenes.pak.gz'), gz)
  console.log(
    `[scenes] ${entries.length} WebP scenes -> raw ${(raw.length / 1024).toFixed(1)} KB, gzip ${(gz.length / 1024).toFixed(1)} KB`,
  )
}

function probeDuration(ffmpeg, filePath) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-i', filePath], { encoding: 'utf8' })
  const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(r.stderr || '')
  if (!m) return NaN
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
}

async function packAudio() {
  if (!source) {
    throw new Error('Set CURE_ASSETS env var to the original game _internal folder.')
  }
  const ffmpeg = findFfmpeg()
  const souDir = path.join(source, 'sou')
  await mkdir(audioDir, { recursive: true })
  await mkdir(tmpDir, { recursive: true })
  const bgms = ['MagicalCure', ...levels.flatMap((l) => [l.music, l.bossMusic])]
  const sfx = ['MikuBeam_sov', 'crowdpeople']
  let totalGz = 0
  for (const [name, srcFile, bitrate] of [
    ...bgms.map((n) => [n, path.join(souDir, n + '_bgm.mp3'), '96k']),
    ...sfx.map((n) => [n, path.join(souDir, n + '.mp3'), '96k']),
  ]) {
    const tmpOut = path.join(tmpDir, name + '.mp3')
    const r = spawnSync(
      ffmpeg,
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', srcFile, '-vn', '-c:a', 'libmp3lame', '-b:a', bitrate, '-ar', '44100', tmpOut],
      { encoding: 'utf8' },
    )
    if (r.status !== 0) throw new Error(`ffmpeg failed on ${name}: ${r.stderr}`)
    const buf = await readFile(tmpOut)
    const gz = gzipSync(buf, { level: 9 })
    await writeFile(path.join(audioDir, name + '.mp3.gz'), gz)
    totalGz += gz.length
    const level = levels.find((l) => l.music === name)
    let note = ''
    if (level) {
      const dur = probeDuration(ffmpeg, tmpOut)
      const diff = Math.abs(dur - level.duration)
      note = ` (dur=${dur.toFixed(2)}s vs ${level.duration.toFixed(2)}s, Δ=${diff.toFixed(2)}s)`
      if (diff > 0.25) console.warn(`  WARNING duration drift on ${name}: ${diff.toFixed(2)}s`)
    }
    console.log(`  audio ${name}: ${(buf.length / 1024).toFixed(0)} KB -> ${(gz.length / 1024).toFixed(0)} KB gz${note}`)
    await rm(tmpOut, { force: true })
  }
  console.log(`[audio] total gzip: ${(totalGz / 1048576).toFixed(2)} MB`)
}

async function packIntro() {
  if (!source) {
    throw new Error('Set CURE_ASSETS env var to the original game _internal folder.')
  }
  const ffmpeg = findFfmpeg()
  const srcVideo = path.join(source, 'mov', 'MagicalCure_OP.mp4')
  if (!existsSync(srcVideo)) throw new Error('Missing intro video: ' + srcVideo)
  await mkdir(packsDir, { recursive: true })
  await mkdir(tmpDir, { recursive: true })

  // Remove stale chunks before writing new ones
  for (const f of await readdir(packsDir)) {
    if (/^intro\.\d+\.gz$/.test(f) || f === 'intro.json') {
      await rm(path.join(packsDir, f), { force: true })
    }
  }

  const tmp720 = path.join(tmpDir, 'intro-720.mp4')
  const tmp540 = path.join(tmpDir, 'intro-540.mp4')
  const encode = (outFile, scale, crf) => {
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      srcVideo,
      '-vf',
      scale,
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      String(crf),
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-ac',
      '2',
      outFile,
    ]
    const r = spawnSync(ffmpeg, args, { encoding: 'utf8' })
    if (r.status !== 0) throw new Error(`ffmpeg video encode failed: ${r.stderr}`)
  }

  console.log('[intro] encoding 1280x720 CRF 28...')
  encode(tmp720, 'scale=1280:720', 28)
  let info = await stat(tmp720)
  let chosen = tmp720
  console.log(`  720p CRF 28: ${(info.size / 1048576).toFixed(2)} MB`)

  if (info.size > 9.5 * 1048576) {
    console.log('[intro] > 9.5 MB, encoding 960x540 CRF 27...')
    encode(tmp540, 'scale=960:540', 27)
    info = await stat(tmp540)
    chosen = tmp540
    console.log(`  540p CRF 27: ${(info.size / 1048576).toFixed(2)} MB`)
    if (info.size > 9.5 * 1048576) {
      console.log('[intro] > 9.5 MB, encoding 854x480 CRF 28...')
      encode(tmp540, 'scale=854:480', 28)
      info = await stat(tmp540)
      console.log(`  480p CRF 28: ${(info.size / 1048576).toFixed(2)} MB`)
    }
  }

  const rawBuf = await readFile(chosen)
  const chunkSize = 2.8 * 1048576
  const chunks = []
  let totalGz = 0
  for (let off = 0, idx = 0; off < rawBuf.length; off += chunkSize, idx++) {
    const slice = rawBuf.subarray(off, Math.min(rawBuf.length, off + chunkSize))
    const gz = gzipSync(slice, { level: 9 })
    const name = `intro.${String(idx).padStart(2, '0')}.gz`
    await writeFile(path.join(packsDir, name), gz)
    chunks.push({ file: name, rawBytes: slice.length, gzBytes: gz.length })
    totalGz += gz.length
    console.log(`  chunk ${name}: ${(slice.length / 1048576).toFixed(2)} MB -> ${(gz.length / 1048576).toFixed(2)} MB gz`)
  }
  await writeFile(
    path.join(packsDir, 'intro.json'),
    JSON.stringify({ mime: 'video/mp4', totalBytes: rawBuf.length, totalGzBytes: totalGz, chunks }),
  )
  await rm(tmp720, { force: true })
  await rm(tmp540, { force: true })
  console.log(`[intro] done: ${(rawBuf.length / 1048576).toFixed(2)} MB raw -> ${(totalGz / 1048576).toFixed(2)} MB gz (${chunks.length} chunks)`)
}

async function main() {
  if (targets.has('sprites')) await packSprites()
  if (targets.has('scenes')) await packScenes()
  if (targets.has('audio')) await packAudio()
  if (targets.has('intro')) await packIntro()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
