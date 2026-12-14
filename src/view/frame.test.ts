import { describe, expect, it } from 'vitest'
import { M124 } from '../data/m124'
import { layout } from '../graph/layout'
import { estimateMeasure } from '../graph/measure'
import { parse } from '../graph/parse'
import { cutCost, cutCount, easeEdges, pickCorner, type Span } from './frame'
import { READABLE } from './drawingView'

const PAD = 24

describe('easeEdges', () => {
  it('stays put when no box is cut', () => {
    const spans: Span[] = [{ lo: 100, hi: 200 }, { lo: 300, hi: 400 }]
    expect(easeEdges(spans, 1, 0, 600, { min: -1000, max: 1000 })).toBe(0)
  })

  it('moves the least it can so neither edge slices a box', () => {
    // a box across the left edge and one across the right edge, with a clear gap to the right of each
    const spans: Span[] = [{ lo: -40, hi: 40 }, { lo: 200, hi: 300 }, { lo: 560, hi: 640 }]
    const t = easeEdges(spans, 1, 0, 600, { min: -1000, max: 1000 })
    expect(cutCount(spans, 1, 0, 600)).toBe(2)
    expect(cutCount(spans, 1, t, 600)).toBe(0)
    expect(Math.abs(t)).toBeLessThanOrEqual(150)
  })

  it('never leaves the allowed range', () => {
    const spans: Span[] = [{ lo: -40, hi: 40 }]
    const t = easeEdges(spans, 1, 0, 600, { min: -5, max: 5 })
    expect(t).toBeGreaterThanOrEqual(-5.5)
    expect(t).toBeLessThanOrEqual(5.5)
  })

  // the real drawing at a readable size, in rooms from a phone to a wide screen, flowing down and flowing right: the
  // opening view centred on the busiest step slices boxes through their labels; easing it must cut less badly at
  // every size, and leave a box sliced near its middle (a quarter to three quarters showing) far more rarely. Often
  // no place cuts nothing, so the test asks for much better, not for perfect
  it('opens the real drawing with its side edges between boxes', () => {
    const k = READABLE, H = 620
    let cost0 = 0, cost1 = 0, halves0 = 0, halves1 = 0
    for (const dir of ['TB', 'LR'] as const) {
      const m = layout(parse(M124), { dir, measure: estimateMeasure })
      m.settle()
      const geo = m.geometry(), b = geo.bounds, TB = dir === 'TB'
      const hub = m.core.filter((n) => n.kind === 'hub').sort((x, y) => y.up.length + y.dn.length - (x.up.length + x.dn.length))[0]
      const hq = geo.nodes.find((q) => q.n === hub)!
      // the along-flow edge starts at the flow's beginning, as the view does
      const along0 = PAD - (TB ? b.y : b.x) * k, alongRoom = TB ? H : 1200
      // the boxes and the red treatment tables beside them
      const seen = [...geo.nodes, ...geo.scheds].filter((q) => {
        const lo = TB ? q.y - q.h / 2 : q.x - q.w / 2, hi = TB ? q.y + q.h / 2 : q.x + q.w / 2
        return along0 + hi * k > 0 && along0 + lo * k < alongRoom
      })
      const spans: Span[] = seen.map((q) => (TB ? { lo: q.x - q.w / 2, hi: q.x + q.w / 2 } : { lo: q.y - q.h / 2, hi: q.y + q.h / 2 }))
      const c0 = TB ? b.x : b.y, cw = TB ? b.w : b.h
      for (let W = 360; W <= 1280; W += 40) {
        const lim = { min: W - PAD - (c0 + cw) * k, max: PAD - c0 * k }
        if (lim.min > lim.max) continue
        const t0 = Math.min(lim.max, Math.max(lim.min, W / 2 - (TB ? hq.x : hq.y) * k))
        const t = easeEdges(spans, k, t0, W, lim)
        expect(Math.abs(t - t0)).toBeLessThanOrEqual(W / 3 + 0.5)
        expect(t).toBeGreaterThanOrEqual(lim.min - 0.5)
        expect(t).toBeLessThanOrEqual(lim.max + 0.5)
        const a = cutCost(spans, k, t0, W), z = cutCost(spans, k, t, W)
        expect(z).toBeLessThanOrEqual(a + 1e-9)
        cost0 += a; cost1 += z
        halves0 += halfCut(spans, k, t0, W); halves1 += halfCut(spans, k, t, W)
      }
    }
    // measured 14 Dec 2026: cost 62.7 -> 21.7 (the best place anywhere in reach scores 16.8), halves 56 -> 16
    expect(cost1).toBeLessThan(cost0 * 0.4)
    expect(halves0).toBeGreaterThan(10)
    expect(halves1).toBeLessThan(halves0 / 3)
  })
})

/** boxes an edge cuts with between a quarter and three quarters of them showing */
function halfCut(spans: Span[], k: number, t: number, room: number) {
  let n = 0
  for (const s of spans) {
    const a = s.lo * k + t, b = s.hi * k + t
    const f = Math.max(0, Math.min(b, room) - Math.max(a, 0)) / (b - a)
    if (f >= 0.25 && f <= 0.75) n++
  }
  return n
}

describe('pickCorner', () => {
  const room = { width: 800, height: 600 }
  const box = (x: number, y: number, hw = 30, hh = 10) => ({ x, y, hw, hh, w: 1 })

  it('keeps the bottom right when it is free', () => {
    expect(pickCorner([box(60, 560)], room, 120, 80)).toBe('br')
  })

  it('goes to the bottom left when only the bottom right is busy', () => {
    expect(pickCorner([box(740, 560)], room, 120, 80)).toBe('bl')
  })

  it('goes to the top right when both bottom corners are busy', () => {
    expect(pickCorner([box(740, 560), box(60, 560)], room, 120, 80)).toBe('tr')
  })

  it('uses the top left when it is the only free corner', () => {
    expect(pickCorner([box(740, 560), box(60, 560), box(740, 40)], room, 120, 80)).toBe('tl')
  })

  // measured on the real drawing in a 593 x 476 room: the bottom right hid two boxes (1,119 px2), the bottom left a
  // sliver of a table (82 px2) beside a big box
  it('weighs how much of the boxes it hides, not how many it touches', () => {
    const bigAtBottomRight = box(720, 540, 60, 40)
    // the bottom left touches two boxes, but only 2 x 20 and 60 x 5 px of them; the bottom right hides 110 x 80 px
    const slivers = [box(0, 550, 12, 10), box(70, 595, 30, 10)]
    expect(pickCorner([bigAtBottomRight, ...slivers, box(740, 40), box(60, 40)], room, 120, 80)).toBe('bl')
  })

  it('stays put unless another corner is clearly better', () => {
    const near = [box(700, 560, 10, 10), box(100, 560, 11, 10), box(740, 40, 60, 40), box(60, 40, 60, 40)]
    expect(pickCorner(near, room, 120, 80)).toBe('br')
    expect(pickCorner(near, room, 120, 80, 'bl')).toBe('bl')
  })
})
