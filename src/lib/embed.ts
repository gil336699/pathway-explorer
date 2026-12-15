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

/**
 * the full page for "Open full page" and printing from an embed: same address, without ?embed. `back` marks a tab
 * opened by Explore, which then offers Done to close itself and return to the page
 */
export function fullPageUrl(hash: string, back = false): string {
  const u = new URL(location.href)
  u.searchParams.delete('embed')
  if (back) u.searchParams.set('back', '1')
  else u.searchParams.delete('back')
  u.hash = hash
  return u.toString()
}

/** true in a tab that Explore opened (when the page around the embed can't fill the screen with it) */
export function openedByExplore(): boolean {
  return new URLSearchParams(location.search).get('back') === '1'
}

// Explore on a phone: the explorer asks the page around it to fill the screen with the frame. The snippet in the
// README answers HELLO with READY when it can, so the explorer knows before the tap; without an answer, Explore opens
// the explorer in its own tab instead.
export const HELLO_MESSAGE = 'pathway-explorer:hello'
export const READY_MESSAGE = 'pathway-explorer:ready'
export const EXPAND_MESSAGE = 'pathway-explorer:expand'

/** asks the page around the embed whether it can fill the screen; calls `ready` if it says so. Returns a stop function */
export function askCanExpand(ready: () => void): () => void {
  if (window.parent === window) return () => {}
  const hear = (e: MessageEvent) => {
    if (e.source === window.parent && e.data?.type === READY_MESSAGE && e.data.expand === true) ready()
  }
  window.addEventListener('message', hear)
  window.parent.postMessage({ type: HELLO_MESSAGE }, '*')
  return () => window.removeEventListener('message', hear)
}

// Scrolling the drawing: once the reader clicks in it, the wheel zooms until the pointer leaves the explorer. A frame
// isn't always told when the pointer leaves it, but the page around it sees the pointer move or the page scroll, so
// the explorer says ENGAGED and the snippet answers AWAY on the first move outside.
export const ENGAGED_MESSAGE = 'pathway-explorer:engaged'
export const AWAY_MESSAGE = 'pathway-explorer:away'

/** tells the page around the embed that the reader is working in the drawing */
export function tellEngaged() {
  if (window.parent !== window) window.parent.postMessage({ type: ENGAGED_MESSAGE }, '*')
}

/** calls `away` when the page around the embed sees the pointer outside it. Returns a stop function */
export function onAway(away: () => void): () => void {
  if (window.parent === window) return () => {}
  const hear = (e: MessageEvent) => {
    if (e.source === window.parent && e.data?.type === AWAY_MESSAGE) away()
  }
  window.addEventListener('message', hear)
  return () => window.removeEventListener('message', hear)
}

/** asks the page around the embed to fill the screen with it (on) or put it back (off) */
export function askExpand(on: boolean) {
  if (window.parent !== window) window.parent.postMessage({ type: EXPAND_MESSAGE, on }, '*')
}
