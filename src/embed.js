// The archive hosts games in an opaque-origin, allow-scripts frame.
export function connect(onMessage, progress) {
  if (window === parent) return
  const hash = new URLSearchParams(location.hash.slice(1))
  const nonce = hash.get('nonce'),
    origin = hash.get('parent')
  if (!nonce || !origin || !URL.canParse(origin)) return
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    !(url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname))
  )
    return
  const channel = new MessageChannel()
  const port = channel.port1
  port.onmessage = (e) => {
    const type = e.data?.type
    if (type === 'STATE_VALUE') progress.receive(e.data.value)
    else onMessage(type)
    if (type === 'pause') port.postMessage({ type: 'PAUSED' })
    if (type === 'dispose') port.close()
  }
  window.addEventListener('error', () => port.postMessage({ type: 'ERROR' }))
  parent.postMessage({ type: 'READY', nonce, releaseId: RELEASE_ID, protocolVersion: 1 }, origin, [
    channel.port2,
  ])
  progress.attach(port)
}
