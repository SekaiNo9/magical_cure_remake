// Zero-dependency browser unpacker for MCPK + gzip sprite/scene packs,
// lazy-decoded gzip audio tracks, and chunked gzip intro video.
// Works inside opaque-origin sandboxed iframes (DecompressionStream + Blob URLs).

async function gunzipToBytes(url, onBytes) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`)
  if (!res.body || typeof DecompressionStream === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ giải nén gzip (DecompressionStream).')
  }
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'))
  const reader = stream.getReader()
  const parts = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    total += value.byteLength
    if (onBytes) onBytes(value.byteLength)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.byteLength
  }
  return out
}

function parseMcpk(bytes) {
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])
  if (magic !== 'MCPK') throw new Error('Gói tài nguyên không đúng định dạng MCPK.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const manifestLen = view.getUint32(4, true)
  const manifestBytes = bytes.subarray(8, 8 + manifestLen)
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes))
  const dataStart = 8 + manifestLen
  const entries = new Map()
  for (const item of manifest) {
    entries.set(item.name, {
      mime: item.mime,
      bytes: bytes.subarray(dataStart + item.offset, dataStart + item.offset + item.length),
    })
  }
  return entries
}

export class AssetPack {
  constructor(entries) {
    this.entries = entries
    this.urls = new Map()
    this.images = new Map()
  }
  has(name) {
    return this.entries.has(name)
  }
  keys() {
    return [...this.entries.keys()]
  }
  getBlobUrl(name) {
    if (this.urls.has(name)) return this.urls.get(name)
    const entry = this.entries.get(name)
    if (!entry) return null
    const url = URL.createObjectURL(new Blob([entry.bytes], { type: entry.mime }))
    this.urls.set(name, url)
    return url
  }
  async getImage(name) {
    if (this.images.has(name)) return this.images.get(name)
    const url = this.getBlobUrl(name)
    if (!url) throw new Error('Thiếu tài nguyên: ' + name)
    const img = new Image()
    img.src = url
    await img.decode()
    this.images.set(name, img)
    return img
  }
  release() {
    for (const url of this.urls.values()) URL.revokeObjectURL(url)
    this.urls.clear()
    this.images.clear()
  }
}

const packCache = new Map()
const audioCache = new Map()

export async function loadPack(url) {
  if (!packCache.has(url)) {
    packCache.set(
      url,
      gunzipToBytes(url)
        .then((bytes) => new AssetPack(parseMcpk(bytes)))
        .catch((err) => {
          packCache.delete(url)
          throw err
        }),
    )
  }
  return packCache.get(url)
}

export async function loadGzipBlob(url, mime) {
  if (!audioCache.has(url)) {
    audioCache.set(
      url,
      gunzipToBytes(url)
        .then((bytes) => URL.createObjectURL(new Blob([bytes], { type: mime })))
        .catch((err) => {
          audioCache.delete(url)
          throw err
        }),
    )
  }
  return audioCache.get(url)
}

export async function loadChunkedVideo(manifestUrl, onProgress) {
  const res = await fetch(manifestUrl)
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${manifestUrl}`)
  const manifest = await res.json()
  const baseUrl = manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1)
  const totalBytes = manifest.totalBytes || 1
  let loaded = 0
  const chunks = []
  for (const chunk of manifest.chunks) {
    const bytes = await gunzipToBytes(baseUrl + chunk.file, (n) => {
      loaded += n
      if (onProgress) onProgress(Math.min(1, loaded / totalBytes))
    })
    chunks.push(bytes)
  }
  const url = URL.createObjectURL(new Blob(chunks, { type: manifest.mime || 'video/mp4' }))
  if (onProgress) onProgress(1)
  return {
    url,
    release() {
      URL.revokeObjectURL(url)
    },
  }
}

export function releaseAllAssets() {
  for (const promise of packCache.values()) {
    promise.then((p) => p.release()).catch(() => {})
  }
  packCache.clear()
  for (const promise of audioCache.values()) {
    promise.then((url) => URL.revokeObjectURL(url)).catch(() => {})
  }
  audioCache.clear()
}
