// What the mouse wheel or a trackpad does over the drawing. Scrolling zooms, like a map. On a page that holds the
// drawing (the lab's site), a reader scrolling the page shouldn't get caught in it, so scrolling zooms only once
// they have clicked or dragged in the drawing, until the pointer leaves the explorer.

type WheelLike = { deltaY: number; deltaMode: number; ctrlKey: boolean; metaKey: boolean }

/** 'zoom' the drawing, or leave the event to the 'page' around it */
export function wheelAction(e: Pick<WheelLike, 'ctrlKey' | 'metaKey'>, inPage: boolean, engaged: boolean): 'zoom' | 'page' {
  // a trackpad pinch arrives as a wheel with ctrl; ⌘ or Ctrl + wheel is asked for on purpose: both always zoom
  if (e.ctrlKey || e.metaKey) return 'zoom'
  return !inPage || engaged ? 'zoom' : 'page'
}

const cap = (v: number, m: number) => Math.max(-m, Math.min(m, v))

/** how much one wheel event zooms by: above 1 zooms in (scrolling up), below 1 zooms out */
export function wheelFactor(e: WheelLike): number {
  if (e.ctrlKey || e.metaKey) {
    // a pinch sends many small steps; a wheel notch with ⌘ or Ctrl about 100: capped at 1.4 times a step
    return Math.exp(-cap(e.deltaY * (e.deltaMode === 1 ? 16 : 1), 34) * 0.01)
  }
  // a plain scroll: a two-finger swipe sends steps of a few px to a few dozen, a mouse notch about 100 px (or 3
  // lines in Firefox). Gentler per px than a pinch, so a swipe doesn't fly to full zoom; a notch is about 1.35 times
  const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1)
  return Math.exp(-cap(px, 120) * 0.003)
}
