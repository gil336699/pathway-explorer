// Living in an iframe on the lab's Squarespace page. The page around it can't see in, so the explorer says how
// tall it wants to be with postMessage, and the snippet in the README sizes the frame (capped to the screen).

/** true inside an iframe, or with ?embed=1 for testing */
export function isEmbedded(): boolean {
  if (new URLSearchParams(location.search).get('embed') === '1') return true
  try {
    return window.self !== window.top
  } catch {
    return true // a cross-origin parent throws on access: that is an embed
  }
}

export const HEIGHT_MESSAGE = 'pathway-explorer:height'

/** posts the document's height to the parent whenever it changes; returns a stop function */
export function postHeight(el: HTMLElement): () => void {
  if (window.parent === window) return () => {}
  let last = 0
  const send = () => {
    const h = Math.ceil(el.getBoundingClientRect().height)
    if (Math.abs(h - last) < 2) return
    last = h
    window.parent.postMessage({ type: HEIGHT_MESSAGE, height: h }, '*')
    // Chrome and Edge 154+ can size the frame themselves (frame-sizing: content-height) when asked. It throws when
    // the host page hasn't opted in, and an error here would take the whole explorer down, so it stays optional.
    try {
      ;(window as Window & { requestResize?: () => void }).requestResize?.()
    } catch {
      // the postMessage above does the job
    }
  }
  const ro = new ResizeObserver(send)
  ro.observe(el)
  send()
  return () => ro.disconnect()
}

/** the full page for "Open full page" and printing from an embed: same address, without ?embed */
export function fullPageUrl(hash: string): string {
  const u = new URL(location.href)
  u.searchParams.delete('embed')
  u.hash = hash
  return u.toString()
}
