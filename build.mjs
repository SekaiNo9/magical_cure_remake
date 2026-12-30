import { build } from 'esbuild'
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const preview = process.argv.includes('--preview')
const withMedia = preview || process.argv.includes('--with-media')
const releaseId = process.env.GAME_RELEASE_ID || 'magical-cure-local'
const out = preview ? 'dist/local' : withMedia ? 'dist/full' : 'dist/web'

await rm(out, { recursive: true, force: true })
await mkdir(out + '/packs', { recursive: true })

for (const name of ['index.html', 'loi-thoai.js']) {
  await copyFile(name, out + '/' + name)
}

// Self-contained bundled fonts from assets/fonts/
const fonts = 'assets/fonts/'
let css = (await readFile('style.css', 'utf8')) + '\n' + (await readFile('story.css', 'utf8'))
const faces = (await readFile(fonts + 'font.css', 'utf8')).split('@font-face').slice(1, 3)
for (const face of faces) {
  const font = face.match(/url\((.*?)\)/)[1]
  const bytes = await readFile(fonts + font)
  css =
    '@font-face' + face.replace(font, 'data:font/woff2;base64,' + bytes.toString('base64')) + css
}
await writeFile(out + '/style.css', css)
await copyFile(fonts + 'commissioner-OFL.txt', out + '/commissioner-OFL.txt')

// Core packed sprites & scenes (< 700 KB total)
await copyFile('assets/packs/sprites.pak.gz', out + '/packs/sprites.pak.gz')
await copyFile('assets/packs/scenes.pak.gz', out + '/packs/scenes.pak.gz')

if (withMedia) {
  await cp('assets/packs/audio', out + '/packs/audio', { recursive: true })
  if (existsSync('assets/packs/intro.json')) {
    const manifest = JSON.parse(await readFile('assets/packs/intro.json', 'utf8'))
    await copyFile('assets/packs/intro.json', out + '/packs/intro.json')
    for (const chunk of manifest.chunks) {
      await copyFile('assets/packs/' + chunk.file, out + '/packs/' + chunk.file)
    }
  }
}

await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  outfile: out + '/game.js',
  define: {
    RELEASE_ID: JSON.stringify(releaseId),
    LOCAL_MEDIA: String(withMedia),
  },
  minify: !preview,
})

await writeFile(
  out + '/status.json',
  JSON.stringify({ ready: true, releaseId, protocolVersion: 1 }),
)
console.log(out, releaseId)
