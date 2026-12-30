import { pets, levels } from './rules.js'

const name = 'magical_cure_v1'
const empty = () => ({ level: 0, pet: 'Negi', complete: false })
export function decodeProgress(raw) {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (
      !Number.isInteger(data?.level) ||
      !levels[data.level] ||
      typeof data.pet !== 'string' ||
      !Object.hasOwn(pets, data.pet)
    )
      return empty()
    return {
      level: data.level,
      pet: data.pet,
      complete: data.level === 2 && data.complete === true,
    }
  } catch {
    return empty()
  }
}

export class Progress {
  constructor(onChange) {
    this.onChange = onChange
    this.data = empty()
    this.waiting = window !== parent
    this.available = true
    if (this.waiting) this.timer = setTimeout(() => this.receive(null, false), 1800)
  }
  readCookie() {
    try {
      const item = document.cookie.split(/;\s*/).find((k) => k.startsWith(name + '='))
      return decodeProgress(item ? decodeURIComponent(item.slice(name.length + 1)) : null)
    } catch {
      return empty()
    }
  }
  init() {
    if (!this.waiting) this.data = this.readCookie()
    this.onChange()
  }
  attach(port) {
    this.port = port
    if (this.waiting) port.postMessage({ type: 'STATE_GET' })
  }
  receive(raw, available = true) {
    if (!this.waiting) return
    clearTimeout(this.timer)
    this.waiting = false
    this.available = available
    this.data = decodeProgress(raw)
    this.onChange()
  }
  unlock(level, pet) {
    const prior = this.port ? this.data : this.readCookie()
    if (prior.level > this.data.level || prior.complete) this.data = prior
    if (level < this.data.level) return
    this.data = {
      level: Math.min(level, 2),
      pet,
      complete: this.data.complete || level === levels.length,
    }
    this.save()
  }
  clear() {
    this.data = empty()
    this.save()
  }
  save() {
    const value = JSON.stringify(this.data)
    if (this.port && this.available) this.port.postMessage({ type: 'STATE_SET', value })
    else if (window === parent) {
      try {
        const path = location.pathname.replace(/[^/]*$/, '')
        document.cookie =
          name +
          '=' +
          encodeURIComponent(value) +
          '; Path=' +
          path +
          '; Max-Age=2592000; SameSite=Lax' +
          (location.protocol === 'https:' ? '; Secure' : '')
        this.available = JSON.stringify(this.readCookie()) === value
      } catch {
        this.available = false
      }
    }
    this.onChange()
  }
}
