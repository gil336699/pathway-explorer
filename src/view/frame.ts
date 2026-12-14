// Where the edges of the view fall. Plain functions, no DOM, so they can be tested with the real drawing.

/** a box's extent along one axis, in drawing units */
export interface Span { lo: number; hi: number }

/** how close to an edge, in screen px, a box may come before it reads as cut */
export const EDGE_MARGIN = 6

/** the boxes that an edge at screen position 0 or `room` slices through, at scale k and offset t. A box that shows
 * only partly, or that sits closer than `margin` to an edge, counts; one wholly off screen does not. */
export function cutCount(spans: Span[], k: number, t: number, room: number, margin = EDGE_MARGIN): number {
  let n = 0
  for (const s of spans) {
    const a = s.lo * k + t, b = s.hi * k + t
    if ((a < margin && b > 0) || (b > room - margin && a < room)) n++
  }
  return n
}

/**
 * How badly the edges cut boxes: each cut box costs a quarter, plus how near it is to being cut in half (a sliver
 * showing, or a box nearly whole, reads as "the drawing goes on"; a label sliced through its middle does not).
 */
export function cutCost(spans: Span[], k: number, t: number, room: number, margin = EDGE_MARGIN): number {
  let c = 0
  for (const s of spans) {
    const a = s.lo * k + t, b = s.hi * k + t
    if (!((a < margin && b > 0) || (b > room - margin && a < room))) continue
    const f = Math.max(0, Math.min(b, room) - Math.max(a, 0)) / Math.max(1e-6, b - a)
    c += 0.25 + Math.min(f, 1 - f)
  }
  return c
}

/**
 * Moves the view across the flow, by at most `maxShift` px and within [min, max], to where its two edges cut boxes
 * least badly (`cutCost`); of equally good places it takes the nearest. Returns the new offset.
 * The drawing at a readable size is often wider than the room, so some boxes must be cut off; this makes the edges
 * fall in the gaps between boxes where it can, and otherwise through a box that is mostly hidden or mostly shown.
 */
export function easeEdges(spans: Span[], k: number, t: number, room: number, lim: { min: number; max: number }, maxShift = room / 3, margin = EDGE_MARGIN): number {
  if (lim.min > lim.max) return t
  const ok = (s: number) => Math.abs(s) <= maxShift && t + s >= lim.min - 0.5 && t + s <= lim.max + 0.5
  // every place where a box edge sits just clear of a view edge, or a box shows a fifth or four fifths, plus staying put
  const cands = [0]
  for (const sp of spans) {
    const a = sp.lo * k + t, b = sp.hi * k + t, w = b - a
    cands.push(margin + 0.5 - a, -b - 0.5, room - margin - 0.5 - b, room + 0.5 - a)
    cands.push(-a - 0.8 * w, -a - 0.2 * w, room - a - 0.2 * w, room - a - 0.8 * w)
  }
  let best = 0, bestC = cutCost(spans, k, t, room, margin)
  for (const s of cands) {
    if (!ok(s)) continue
    const c = cutCost(spans, k, t + s, room, margin)
    if (c < bestC - 1e-9 || (Math.abs(c - bestC) <= 1e-9 && Math.abs(s) < Math.abs(best))) { best = s; bestC = c }
  }
  return t + best
}

export type Corner = 'br' | 'bl' | 'tr' | 'tl'

/** a box on screen, by its centre and half sizes; `w` weighs how much it matters that it stays visible */
export interface ScreenBox { x: number; y: number; hw: number; hh: number; w: number }

/**
 * The corner for the overview map that hides the least of the boxes (overlap area times weight), in the order bottom
 * right, bottom left, top right, top left. It stays in its `current` corner unless another hides clearly less (a
 * quarter less), so it doesn't hop from corner to corner while the drawing is moved.
 */
export function pickCorner(boxes: ScreenBox[], room: { width: number; height: number }, mw: number, mh: number, current?: Corner, gap = 10): Corner {
  const hidden = (c: Corner) => {
    const x0 = c === 'bl' || c === 'tl' ? gap : room.width - gap - mw
    const y0 = c === 'tr' || c === 'tl' ? gap : room.height - gap - mh
    const x1 = x0 + mw, y1 = y0 + mh
    let a = 0
    for (const q of boxes) {
      const ox = Math.min(x1, q.x + q.hw) - Math.max(x0, q.x - q.hw), oy = Math.min(y1, q.y + q.hh) - Math.max(y0, q.y - q.hh)
      if (ox > 0 && oy > 0) a += ox * oy * q.w
    }
    return a
  }
  const order: Corner[] = ['br', 'bl', 'tr', 'tl']
  let best: Corner = 'br', bestA = Infinity
  for (const c of order) {
    const a = hidden(c)
    if (a < bestA) { best = c; bestA = a }
  }
  if (current && current !== best && hidden(current) <= bestA * 1.25 + 1) return current
  return best
}
