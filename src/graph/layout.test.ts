import { describe, expect, it } from 'vitest'
import { M124 } from '../data/m124'
import { layout, type Dir } from './layout'
import { estimateMeasure } from './measure'
import { parse } from './parse'

const measure = estimateMeasure
const build = (text: string, dir: Dir = 'LR') => {
  const g = parse(text)
  const m = layout(g, { dir, measure })
  m.settle()
  return m
}

// boxes for the T-bar gap tests: a mark's points, a node's rectangle, and the clear space between two rectangles
type Box = { x0: number; y0: number; x1: number; y1: number }
const pointsBox = (pts: string): Box => {
  const p = pts.trim().split(/\s+/).map((s) => s.split(',').map(Number))
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1])
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}
const nodeBox = (g: { x: number; y: number; w: number; h: number }): Box => ({ x0: g.x - g.w / 2, y0: g.y - g.h / 2, x1: g.x + g.w / 2, y1: g.y + g.h / 2 })
const rectGap = (a: Box, b: Box) => Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1)

// a random flow like the applet's stress tests: hidden levels, arrows forward, a few unmarked loops and blockers
function random(n: number, seed: number): string {
  let a = seed
  const r = () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const K = Math.max(4, Math.round(Math.sqrt(n) * 1.6)), lvl: number[] = [], lines: string[] = []
  const name = (i: number) => 'N' + (i + 1)
  for (let i = 0; i < n; i++) { lvl.push(Math.floor(r() * K)); lines.push(name(i) + (r() < 0.3 ? ' [text]' : ' [mol]')) }
  for (let i = 0; i < n; i++) {
    const outs = 1 + Math.floor(r() * 2.2)
    for (let k = 0; k < outs; k++) {
      const c: number[] = []
      for (let j = 0; j < n; j++) if (lvl[j] > lvl[i] && lvl[j] <= lvl[i] + 3) c.push(j)
      if (c.length) lines.push(name(i) + ' -> ' + name(c[Math.floor(r() * c.length)]))
    }
  }
  for (let k = 0; k < Math.round(n / 25); k++) { const i = Math.floor(r() * n), j = Math.floor(r() * n); if (lvl[j] < lvl[i]) lines.push(name(i) + ' -> ' + name(j)) }
  for (let k = 0; k < Math.round(n / 15); k++) { const j = Math.floor(r() * n); lines.push(`Blocker ${k + 1} [drug]`, `Blocker ${k + 1} -| ${name(j)}`) }
  return lines.join('\n')
}

// an independent check: sample every drawn path and test it against every box (grown by 1 unit), except the two it joins
function pathsThroughBoxes(text: string, dir: Dir): number {
  const m = build(text, dir)
  const geo = m.geometry()
  const boxes = geo.nodes.map((q) => ({ id: q.n.id, x0: q.x - q.w / 2 - 1, x1: q.x + q.w / 2 + 1, y0: q.y - q.h / 2 - 1, y1: q.y + q.h / 2 + 1 }))
  let bad = 0
  for (const q of geo.edges) {
    const nums = q.d.match(/-?\d+(\.\d+)?/g)!.map(Number)
    const cmds = q.d.match(/[MLC]/g)!
    let i = 0, px = 0, py = 0
    const pts: [number, number][] = []
    for (const c of cmds) {
      if (c === 'M' || c === 'L') { px = nums[i++]; py = nums[i++]; pts.push([px, py]) }
      else {
        const [x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 6); i += 6
        for (let k = 1; k <= 24; k++) {
          const t = k / 24, s = 1 - t
          pts.push([s * s * s * px + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3, s * s * s * py + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3])
        }
        px = x3; py = y3
      }
    }
    for (const b of boxes) {
      if (b.id === q.e.s || b.id === q.e.t) continue
      if (pts.some(([x, y]) => x > b.x0 + 2 && x < b.x1 - 2 && y > b.y0 + 2 && y < b.y1 - 2)) bad++
    }
  }
  return bad
}

describe('parse', () => {
  it('reads nodes, kinds, tags, arrows and loops', () => {
    const g = parse('# c\nMIF [mol, up, sub=nuclease, g=n]\nAIF -> MIF\nMIF -| Cell death\nB <- A\nX -> Y [loop]')
    expect(g.errors).toEqual([])
    const mif = g.nodes.find((n) => n.id === 'MIF')!
    expect(mif).toMatchObject({ kind: 'mol', reg: 'up', sub: 'nuclease', g: 'n' })
    expect(g.edges).toEqual([
      { s: 'AIF', t: 'MIF', type: 'act', loop: false },
      { s: 'MIF', t: 'Cell death', type: 'inh', loop: false },
      { s: 'A', t: 'B', type: 'act', loop: false },
      { s: 'X', t: 'Y', type: 'act', loop: true },
    ])
  })
  it('keeps copies apart but shows the same label', () => {
    const g = parse('NLRP3~g [mol]\nNLRP3~n [mol]')
    expect(g.nodes.map((n) => [n.id, n.label])).toEqual([['NLRP3~g', 'NLRP3'], ['NLRP3~n', 'NLRP3']])
  })
  it('reports an arrow with a missing side', () => {
    expect(parse('A ->').errors[0]).toMatch(/Line 1/)
    expect(parse(' -> B').errors.length).toBe(1)
  })
  it('never makes a blank box, and says so for chained or self arrows', () => {
    const g = parse('~50 kDa fragment -> AIF\n[mol]')
    expect(g.nodes.map((n) => n.label)).toEqual(['~50 kDa fragment', 'AIF'])
    const m = layout(g, { dir: 'LR', measure })
    m.settle()
    expect(m.geometry().edges.every((e) => !e.d.includes('NaN') && !e.d.includes('Infinity'))).toBe(true)
    expect(parse('A -> B -> C').errors[0]).toMatch(/one arrow per line/)
    expect(parse('A -> A').errors[0]).toMatch(/itself/)
  })
})

describe('layout of sheet M-124', () => {
  for (const dir of ['LR', 'TB'] as const) {
    it(`keeps every box apart and no line through a box (${dir})`, () => {
      const m = build(M124, dir)
      const geo = m.geometry()
      expect(m.check()).toBe(0)
      expect(geo.hits).toBe(0)
      expect(pathsThroughBoxes(M124, dir)).toBe(0)
    })
  }
  it('folds single-target drugs into red tables on their targets', () => {
    const m = build(M124)
    expect(m.drugCount).toBe(19)
    expect(m.byId.get('MIF')!.drugs!.map((d) => d.label)).toEqual(['MIF nuclease inhibitors'])
  })
  it('traces what leads to MIF and what follows it', () => {
    const m = build(M124)
    const tr = m.trace('MIF')!
    expect([...tr.down].map((n) => n.id)).toEqual(['Cell death'])
    // upstream: the causes, α-synuclein, aggregation, stress, c-Abl, Parkin, AIMP2, PARP-1, PAR and AIF
    const up = new Set([...tr.up].map((n) => n.label))
    for (const l of ['AIF', 'PAR', 'PARP-1', 'AIMP2', 'Parkin', 'c-Abl', 'α-Syn aggregation', 'Nitrative oxidative stress', 'Autosomal dominant PD']) expect(up.has(l)).toBe(true)
    expect(up.has('Cell death')).toBe(false)
  })
  it('leaves loop arrows out of a trace, so no box both leads to a box and follows it', () => {
    const m = build(M124)
    expect(m.loops).toBeGreaterThan(0)
    for (const n of m.core) {
      const tr = m.trace(n.id)!
      const both = [...tr.up].filter((x) => tr.down.has(x)).map((x) => x.id)
      expect(both, n.id).toEqual([])
    }
  })
  it('draws nitrative oxidative stress straight to PARP-1, along the flow', () => {
    const e = build(M124).E.find((x) => x.s === 'Nitrative oxidative stress' && x.t === 'PARP-1')
    expect(e).toMatchObject({ type: 'act', rev: false })
  })
  it('traces a drug as its target', () => {
    const m = build(M124)
    expect(m.trace('MIF nuclease inhibitors')!.node.id).toBe('MIF')
  })
  for (const dir of ['LR', 'TB'] as const) {
    it(`stands every red table's T-bar off its box (${dir})`, () => {
      const geo = build(M124, dir).geometry()
      expect(geo.scheds.length).toBe(18) // 19 treatments in 18 tables (two on microglia activation)
      for (const sc of geo.scheds) {
        const node = geo.nodes.find((g) => g.n === sc.n)!
        expect(rectGap(pointsBox(sc.bar), nodeBox(node))).toBeGreaterThanOrEqual(3)
      }
    })
  }
  it('stands a routed T-bar off its box too', () => {
    const geo = build('A [mol]\nB [mol]\nC [mol]\nD [mol]\nA -> B\nC -> D\nB -| D').geometry()
    const e = geo.edges.find((g) => g.e.type === 'inh')!
    expect(e.mark.kind).toBe('tbar')
    const node = geo.nodes.find((g) => g.n.id === 'D')!
    expect(rectGap(pointsBox(e.mark.pts), nodeBox(node))).toBeGreaterThanOrEqual(3)
  })
  it('gives the same layout every time', () => {
    const a = build(M124).geometry(), b = build(M124).geometry()
    expect(a.edges.map((e) => e.d)).toEqual(b.edges.map((e) => e.d))
  })
})

describe('layout under stress', () => {
  it('lays out 300 random nodes with nothing through a box', () => {
    const text = random(300, 11)
    const m = build(text)
    expect(m.check()).toBe(0)
    expect(m.geometry().hits).toBe(0)
    expect(pathsThroughBoxes(text, 'LR')).toBe(0)
    expect(pathsThroughBoxes(text, 'TB')).toBe(0)
  })
  it('handles an empty graph, one node, a self-loop and a two-cycle', () => {
    for (const t of ['', 'A', 'A -> A', 'A -> B\nB -> A', 'A -> B [loop]\nB -> A']) {
      const m = build(t)
      const geo = m.geometry()
      expect(Number.isFinite(geo.bounds.w)).toBe(true)
      for (const e of geo.edges) expect(e.d).not.toMatch(/NaN|Infinity/)
    }
  })
  it('handles a node with 40 inputs and very long labels', () => {
    const lines = Array.from({ length: 40 }, (_, i) => `Input number ${i} with a rather long descriptive name that wraps -> Hub`)
    const m = build(lines.join('\n'))
    expect(m.check()).toBe(0)
    for (const e of m.geometry().edges) expect(e.d).not.toMatch(/NaN/)
  })
})
