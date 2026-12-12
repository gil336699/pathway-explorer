// The flow graph engine: a layered layout after Sugiyama, Tagawa and Toda (1981) and Gansner et al. (1993, the "dot"
// paper), with placement by a force solver instead of a one-shot formula. Ported from Flow Graph Applet 0.2.
//   1  Cycles: arrows marked [loop], and any other arrow that closes a cycle, are turned round for the layout only.
//   2  Layers: longest path from the sources, then nodes with more outputs than inputs slide toward their targets.
//   3  Dummies: a line that spans several layers gets one waypoint per layer, so it holds a slot like a node.
//   4  Order: median and barycentre sweeps plus neighbour swaps; the order with the fewest crossings is kept.
//   5  Placement: springs pull every node level with its neighbours (lines through waypoints pull 8 times harder, so
//      long lines run straight); after each pull an exact isotonic projection (pool adjacent violators) restores the
//      spacing between neighbours, so boxes, lines and labels can never overlap.
//   6  Routing: one monotone cubic spline per line through its ports and waypoints, tested against every box; a curve
//      that would clip a box is softened, then flattened, then held straight through the layer so it bends only in
//      the empty gap. No line passes through a box.
// u runs along the flow and v across it; Right flow draws (u, v) as (x, y), Down flow as (v, u).

import { MONO, SANS, type Measure } from './measure'
import type { EdgeType, Graph, Kind, SourceNode } from './parse'

export const S = {
  name: 13, mono: 12.5, drug: 13, sub: 12, lh: 16, subLh: 15, padX: 8, padY: 5,
  wrapText: 108, wrapBox: 150, wrapDrug: 132,
  annGap: 14, // node to its drug table
  layerGap: 44, layerGapMax: 120,
  gapNode: 18, gapNodeTB: 26, gapDummy: 12, gapDD: 8,
  portStep: 7, arrowL: 8, arrowW: 2.2, tbar: 5,
  barT: 1.6, // thickness of a T-bar, in drawing units, so it scales like an arrowhead
  barGap: 4, // clear space between a T-bar and the box it blocks, so the T reads as a T and not as part of the box
  stub: 3, // straight run where a line meets a box
  clear: 5, // least room a curve keeps from any box it passes
} as const

export type Dir = 'LR' | 'TB'

interface ItemBase {
  rank: number
  order: number
  u: number
  v: number
  up: Seg[]
  dn: Seg[]
}

export interface Dummy extends ItemBase {
  isDummy: true
  edge: LEdge
}

export interface SchedRow {
  id: string
  label: string
  lines: string[]
  top: number
  h: number
}

export interface Sched {
  rows: SchedRow[]
  w: number
  h: number
  font: string
  hu: number
  hv: number
}

export interface LNode extends ItemBase {
  isDummy: false
  id: string
  label: string
  kind: Kind
  reg: 'up' | 'down' | null
  sub: string | null
  g: string | null
  font: string
  lines: string[]
  subLines: string[]
  boxed: boolean
  w: number
  h: number
  hu: number
  hv: number
  extA: number
  extB: number
  thick: number
  idx: number
  drugs: LNode[] | null
  host: LNode | null
  sched: Sched | null
  pin: number | null
}

export type Item = LNode | Dummy

export interface Seg {
  a: Item
  b: Item
  e: LEdge
  pa: number
  pb: number
  w: number
}

export interface LEdge {
  i: number
  s: string
  t: string
  type: EdgeType
  hinted: boolean
  S: LNode
  T: LNode
  /** turned round for the layout (a loop) */
  rev: boolean
  /** turned round by the engine, not by a [loop] mark */
  auto: boolean
  a: LNode
  b: LNode
  chain: Item[]
  segs: Seg[]
}

export interface GeoNode { n: LNode; x: number; y: number; w: number; h: number }
export interface GeoSched { n: LNode; x: number; y: number; w: number; h: number; line: string; bar: string }
export interface GeoEdge { e: LEdge; d: string; mark: { kind: 'tbar' | 'arrow'; pts: string }; long: number }
export interface Bounds { x: number; y: number; w: number; h: number }
export interface Geometry { nodes: GeoNode[]; scheds: GeoSched[]; edges: GeoEdge[]; bounds: Bounds; hits: number }

export interface Trace { node: LNode; up: Set<LNode>; down: Set<LNode> }

export interface Model {
  TB: boolean
  nodes: LNode[]
  core: LNode[]
  E: LEdge[]
  layers: Item[][]
  L: number
  dummyCount: number
  byId: Map<string, LNode>
  buildMs: number
  loops: number
  drugCount: number
  step(iters?: number): number
  settle(maxIters?: number): number
  geometry(): Geometry
  check(): number
  hits(): number
  held(): { held: number; of: number }
  trace(id: string): Trace | null
  crossings(): number
  setAir(f: number): void
  getAir(): number
}

export interface LayoutOptions {
  dir?: Dir
  measure: Measure
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export function layout(graph: Graph, opts: LayoutOptions): Model {
  const TB = opts.dir === 'TB'
  const measure = opts.measure
  const t0 = now()

  // ---------- sizes ----------
  const wrap = (t: string, font: string, maxW: number): string[] => {
    const lines: string[] = []
    let cur = ''
    for (const w of t.split(/\s+/)) {
      const next = cur ? cur + ' ' + w : w
      if (cur && measure(next, font) > maxW) {
        lines.push(cur)
        cur = w
      } else cur = next
    }
    if (cur) lines.push(cur)
    return lines.length ? lines : ['']
  }

  const makeNode = (src: SourceNode): LNode => {
    const mono = src.kind === 'mol'
    const px = src.kind === 'drug' ? S.drug : mono ? S.mono : S.name
    const font = (src.kind === 'hub' ? '600 ' : '400 ') + px + 'px ' + (mono ? MONO : SANS)
    const maxW = src.kind === 'drug' ? S.wrapDrug : src.kind === 'text' ? S.wrapText : S.wrapBox
    const pre = src.reg === 'up' ? '↑ ' : src.reg === 'down' ? '↓ ' : ''
    const lines = wrap(pre + src.label, font, maxW)
    let w = Math.max(...lines.map((l) => measure(l, font)))
    let h = lines.length * S.lh
    let subLines: string[] = []
    if (src.sub) {
      const sf = '400 ' + S.sub + 'px ' + MONO
      subLines = wrap(src.sub, sf, Math.max(maxW, w))
      w = Math.max(w, ...subLines.map((l) => measure(l, sf)))
      h += S.subLh * subLines.length
    }
    const boxed = src.kind !== 'text'
    return {
      isDummy: false, id: src.id, label: src.label, kind: src.kind, reg: src.reg, sub: src.sub, g: src.g,
      font, lines, subLines, boxed,
      w: Math.ceil(w + (boxed ? 2 * S.padX : 6)), h: Math.ceil(h + (boxed ? 2 * S.padY : 2)),
      hu: 0, hv: 0, extA: 0, extB: 0, thick: 0, idx: 0,
      drugs: null, host: null, sched: null, pin: null,
      rank: 0, order: 0, u: 0, v: 0, up: [], dn: [],
    }
  }

  const schedule = (n: LNode, drugs: LNode[]): Sched => {
    const font = '400 ' + S.drug + 'px ' + SANS
    let w = 0, h = 0
    const rows = drugs.map((d) => {
      const lines = wrap(d.label, font, S.wrapDrug)
      const row: SchedRow = { id: d.id, label: d.label, lines, top: h, h: lines.length * S.lh + 2 * S.padY }
      h += row.h
      w = Math.max(w, ...lines.map((l) => measure(l, font)))
      return row
    })
    void n
    return { rows, w: Math.ceil(w + 2 * S.padX), h: Math.ceil(h), font, hu: 0, hv: 0 }
  }

  const nodes = graph.nodes.map(makeNode)
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const raw = graph.edges.filter((e) => byId.has(e.s) && byId.has(e.t) && e.s !== e.t)

  // drugs that block exactly one target become a red table on that target, outside the flow
  const outs = new Map(nodes.map((n) => [n.id, [] as typeof raw]))
  const ins = new Map(nodes.map((n) => [n.id, [] as typeof raw]))
  for (const e of raw) {
    outs.get(e.s)!.push(e)
    ins.get(e.t)!.push(e)
  }
  const annEdges = new Set<(typeof raw)[number]>()
  for (const n of nodes) {
    if (n.kind !== 'drug') continue
    const o = outs.get(n.id)!
    if (ins.get(n.id)!.length || o.length !== 1 || o[0].type !== 'inh') continue
    const t = byId.get(o[0].t)!
    if (t.kind === 'drug') continue
    n.host = t
    ;(t.drugs ??= []).push(n)
    annEdges.add(o[0])
    if (!n.g) n.g = t.g
  }
  for (const n of nodes) if (n.drugs) n.sched = schedule(n, n.drugs)
  const core = nodes.filter((n) => !n.host)
  core.forEach((n, i) => { n.idx = i })

  const E: LEdge[] = raw.filter((e) => !annEdges.has(e)).map((e, i) => {
    const Sn = byId.get(e.s)!, Tn = byId.get(e.t)!
    return { i, s: e.s, t: e.t, type: e.type, hinted: e.loop, S: Sn, T: Tn, rev: e.loop, auto: false, a: Sn, b: Tn, chain: [], segs: [] }
  })

  // 1 cycles: depth-first search over the arrows as they will be laid out; an arrow back to the path is turned round
  const adj = new Map<LNode, { e: LEdge; b: LNode }[]>(core.map((n) => [n, []]))
  for (const e of E) adj.get(e.rev ? e.T : e.S)!.push({ e, b: e.rev ? e.S : e.T })
  const indeg = new Map<LNode, number>(core.map((n) => [n, 0]))
  for (const e of E) {
    const b = e.rev ? e.S : e.T
    indeg.set(b, indeg.get(b)! + 1)
  }
  const state = new Map<LNode, number>()
  for (const r of core.filter((n) => indeg.get(n) === 0).concat(core)) {
    if (state.get(r)) continue
    const stack: [LNode, number][] = [[r, 0]]
    state.set(r, 1)
    while (stack.length) {
      const top = stack[stack.length - 1], v = top[0], list = adj.get(v)!
      if (top[1] < list.length) {
        const { e, b } = list[top[1]++]
        const s = state.get(b)
        if (s === 1) {
          e.rev = !e.rev
          e.auto = !e.hinted
        } else if (!s) {
          state.set(b, 1)
          stack.push([b, 0])
        }
      } else {
        state.set(v, 2)
        stack.pop()
      }
    }
  }
  for (const e of E) {
    e.a = e.rev ? e.T : e.S
    e.b = e.rev ? e.S : e.T
  }

  // 2 layers
  const preds = new Map<LNode, LNode[]>(core.map((n) => [n, []]))
  const succs = new Map<LNode, LNode[]>(core.map((n) => [n, []]))
  for (const e of E) {
    succs.get(e.a)!.push(e.b)
    preds.get(e.b)!.push(e.a)
  }
  const deg = new Map<LNode, number>(core.map((n) => [n, preds.get(n)!.length]))
  const topo: LNode[] = []
  const queue = core.filter((n) => deg.get(n) === 0)
  for (let qi = 0; qi < queue.length; qi++) {
    const v = queue[qi]
    topo.push(v)
    for (const b of succs.get(v)!) {
      deg.set(b, deg.get(b)! - 1)
      if (!deg.get(b)) queue.push(b)
    }
  }
  for (const v of topo) {
    v.rank = 0
    for (const p of preds.get(v)!) v.rank = Math.max(v.rank, p.rank + 1)
  }
  for (let it = 0; it < 6; it++) {
    let moved = false
    for (let k = topo.length - 1; k >= 0; k--) {
      const v = topo[k], P = preds.get(v)!, Q = succs.get(v)!
      if (P.length >= Q.length || !Q.length) continue
      const hi = Math.min(...Q.map((s) => s.rank)) - 1
      if (hi > v.rank) {
        v.rank = hi
        moved = true
      }
    }
    if (!moved) break
  }
  const minR = core.length ? Math.min(0, ...core.map((v) => v.rank)) : 0
  for (const v of core) v.rank -= minR
  const L = core.length ? Math.max(...core.map((v) => v.rank)) + 1 : 0

  // 3 dummies
  const items: Item[] = core.slice()
  let dummyCount = 0
  for (const e of E) {
    e.chain = [e.a]
    for (let r = e.a.rank + 1; r < e.b.rank; r++) {
      const d: Dummy = { isDummy: true, rank: r, edge: e, v: 0, u: 0, order: 0, up: [], dn: [] }
      e.chain.push(d)
      items.push(d)
      dummyCount++
    }
    e.chain.push(e.b)
  }
  for (const e of E) {
    e.segs = []
    for (let k = 0; k < e.chain.length - 1; k++) {
      const a = e.chain[k], b = e.chain[k + 1]
      const g: Seg = { a, b, e, pa: 0, pb: 0, w: a.isDummy && b.isDummy ? 8 : a.isDummy || b.isDummy ? 2 : 1 }
      a.dn.push(g)
      b.up.push(g)
      e.segs.push(g)
    }
  }

  // node sizes in layout axes; a node grows to give each port its own place
  for (const n of core) {
    const ports = Math.max(n.up.length, n.dn.length)
    if (TB) n.w = Math.max(n.w, ports * S.portStep + 8)
    else n.h = Math.max(n.h, ports * S.portStep + 8)
    n.hu = (TB ? n.h : n.w) / 2
    n.hv = (TB ? n.w : n.h) / 2
    n.extA = n.hv
    n.extB = n.hv
    n.thick = 2 * n.hu
    if (n.sched) {
      const sc = n.sched
      sc.hu = (TB ? sc.h : sc.w) / 2
      sc.hv = (TB ? sc.w : sc.h) / 2
      n.extA = n.hv + S.annGap + 2 * sc.hv
      n.thick = Math.max(n.thick, 2 * sc.hu)
    }
  }

  // 4 order
  const layers: Item[][] = Array.from({ length: L }, () => [])
  const seen = new Set<Item>()
  const visit = (start: Item) => {
    // iterative depth-first walk, so very long chains can't overflow the stack
    const st: Item[] = [start]
    while (st.length) {
      const v = st.pop()!
      if (seen.has(v)) continue
      seen.add(v)
      layers[v.rank].push(v)
      for (let k = v.dn.length - 1; k >= 0; k--) st.push(v.dn[k].b)
    }
  }
  core.slice().sort((x, y) => x.rank - y.rank || x.idx - y.idx).forEach(visit)
  for (const v of items) if (!seen.has(v)) visit(v)
  const renumber = (layer: Item[]) => layer.forEach((v, i) => { v.order = i })
  layers.forEach(renumber)

  const median = (v: Item, side: number): number => {
    const segs = side ? v.dn : v.up
    const P = segs.map((g) => (side ? g.b : g.a).order).sort((x, y) => x - y), m = P.length
    if (!m) return -1
    if (m % 2) return P[(m - 1) / 2]
    if (m === 2) return (P[0] + P[1]) / 2
    const l = P[m / 2 - 1] - P[0], r = P[m - 1] - P[m / 2]
    return l + r ? (P[m / 2 - 1] * r + P[m / 2] * l) / (l + r) : (P[m / 2 - 1] + P[m / 2]) / 2
  }
  const bary = (v: Item, side: number): number => {
    const segs = side ? v.dn : v.up
    if (!segs.length) return -1
    let s = 0
    for (const g of segs) s += (side ? g.b : g.a).order
    return s / segs.length
  }
  const sortLayer = (layer: Item[], side: number, key: (v: Item, side: number) => number) => {
    const keyed = layer.map((v, i) => ({ v, k: key(v, side), i }))
    const movable = keyed.filter((o) => o.k >= 0).sort((x, y) => x.k - y.k || x.i - y.i)
    let j = 0
    const res = keyed.map((o) => (o.k < 0 ? o : null))
    for (let i = 0; i < res.length; i++) if (!res[i]) res[i] = movable[j++]
    res.forEach((o, i) => {
      layer[i] = o!.v
      o!.v.order = i
    })
  }
  const crossBetween = (i: number): number => {
    const segs: [number, number][] = []
    for (const v of layers[i]) for (const g of v.dn) segs.push([g.a.order, g.b.order])
    segs.sort((x, y) => x[0] - y[0] || x[1] - y[1])
    const n = layers[i + 1].length, bit = new Float64Array(n + 2)
    let c = 0, seenN = 0
    for (const [, b] of segs) {
      let s = 0
      for (let x = b + 1; x > 0; x -= x & -x) s += bit[x]
      c += seenN - s
      for (let x = b + 1; x <= n + 1; x += x & -x) bit[x]++
      seenN++
    }
    return c
  }
  const crossings = () => {
    let c = 0
    for (let i = 0; i < L - 1; i++) c += crossBetween(i)
    return c
  }
  const pairCross = (v: Item, w: Item) => {
    let c = 0
    for (const g of v.up) for (const h of w.up) if (g.a.order > h.a.order) c++
    for (const g of v.dn) for (const h of w.dn) if (g.b.order > h.b.order) c++
    return c
  }
  const transpose = () => {
    let improved = true, guard = 0
    while (improved && guard++ < 10) {
      improved = false
      for (const layer of layers) {
        for (let k = 0; k < layer.length - 1; k++) {
          const v = layer[k], w = layer[k + 1]
          if (pairCross(w, v) < pairCross(v, w)) {
            layer[k] = w
            layer[k + 1] = v
            w.order = k
            v.order = k + 1
            improved = true
          }
        }
      }
    }
  }
  // two rules from the same start, median (Gansner) and barycentre (Sugiyama); the order with fewest crossings wins
  const init = layers.map((l) => l.slice())
  let best = init, bestC = crossings()
  for (const key of [median, bary]) {
    init.forEach((l, i) => {
      layers[i] = l.slice()
      renumber(layers[i])
    })
    for (let it = 0; it < 32 && bestC > 0; it++) {
      if (it % 2 === 0) for (let i = 1; i < L; i++) sortLayer(layers[i], 0, key)
      else for (let i = L - 2; i >= 0; i--) sortLayer(layers[i], 1, key)
      transpose()
      const c = crossings()
      if (c < bestC) {
        bestC = c
        best = layers.map((l) => l.slice())
      }
    }
  }
  best.forEach((l, i) => {
    layers[i] = l.slice()
    renumber(layers[i])
  })

  // ports: lines leave and enter each side in the order of their far ends, so they don't cross at the box
  for (const n of core) {
    for (const side of [0, 1]) {
      const segs = (side ? n.dn : n.up).slice().sort((x, y) => (side ? x.b.order - y.b.order : x.a.order - y.a.order) || x.e.i - y.e.i)
      const k = segs.length, avail = Math.max(0, 2 * n.hv - 8), step = k > 1 ? Math.min(S.portStep, avail / (k - 1)) : 0
      segs.forEach((g, j) => {
        const off = (j - (k - 1) / 2) * step
        if (side) g.pa = off
        else g.pb = off
      })
    }
  }

  // 5 placement; air widens every gap across the flow, so spare room on the screen becomes space between lines
  let air = 1
  const sep = (a: Item, b: Item) => {
    const gap = a.isDummy && b.isDummy ? S.gapDD : a.isDummy || b.isDummy ? S.gapDummy : TB ? S.gapNodeTB : S.gapNode
    return (a.isDummy ? 0 : a.extB) + (b.isDummy ? 0 : b.extA) + gap * air
  }
  for (const layer of layers) {
    let v = 0
    layer.forEach((it, k) => {
      if (k) v += sep(layer[k - 1], it)
      it.v = v
    })
    const mid = v / 2
    for (const it of layer) it.v -= mid
  }
  const sweepLayer = (layer: Item[]): number => {
    const n = layer.length
    if (!n) return 0
    const t = new Float64Array(n), w = new Float64Array(n), C = new Float64Array(n)
    for (let k = 0; k < n; k++) {
      const v = layer[k]
      let s = 0, ws = 0
      for (const g of v.up) { s += g.w * (g.a.v + g.pa - g.pb); ws += g.w }
      for (const g of v.dn) { s += g.w * (g.b.v + g.pb - g.pa); ws += g.w }
      const pin = v.isDummy ? null : v.pin
      if (pin != null) { t[k] = pin; w[k] = 1e6 }
      else if (ws > 0) { t[k] = s / ws; w[k] = ws }
      else { t[k] = v.v; w[k] = 0.05 }
      if (k) C[k] = C[k - 1] + sep(layer[k - 1], v)
    }
    const bs: number[] = [], bw: number[] = [], blo: number[] = []
    for (let k = 0; k < n; k++) {
      let s = (t[k] - C[k]) * w[k], ws = w[k], lo = k
      while (bs.length && bs[bs.length - 1] / bw[bw.length - 1] > s / ws) {
        s += bs.pop()!
        ws += bw.pop()!
        lo = blo.pop()!
      }
      bs.push(s)
      bw.push(ws)
      blo.push(lo)
    }
    let moved = 0, hi = n
    for (let b = bs.length - 1; b >= 0; b--) {
      const z = bs[b] / bw[b]
      for (let k = blo[b]; k < hi; k++) {
        const nv = z + C[k]
        moved += Math.abs(nv - layer[k].v)
        layer[k].v = nv
      }
      hi = blo[b]
    }
    return moved
  }
  const step = (iters = 1): number => {
    let moved = 0
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < L; i++) moved += sweepLayer(layers[i])
      for (let i = L - 1; i >= 0; i--) moved += sweepLayer(layers[i])
      if (items.length) {
        let m = 0
        for (const v of items) m += v.v
        m /= items.length
        for (const v of items) v.v -= m
      }
    }
    return moved / Math.max(1, items.length) / Math.max(1, iters)
  }
  /** Runs the solver until it stops moving (or the cap), and returns the steps taken. */
  const settle = (maxIters = 600): number => {
    let calm = 0, k = 0
    for (; k < maxIters && calm < 10; k++) calm = step(1) < 0.02 ? calm + 1 : 0
    return k
  }

  // u positions: each layer is as thick as its widest box; each gap grows with how far its lines must travel across
  const layerU = new Float64Array(L), layerT = new Float64Array(L)
  for (let i = 0; i < L; i++) {
    let t = 0
    for (const v of layers[i]) if (!v.isDummy) t = Math.max(t, v.thick)
    layerT[i] = t
  }
  const gapAfter = (i: number) => {
    let m = 0, n = 0
    for (const v of layers[i]) for (const g of v.dn) { n++; m = Math.max(m, Math.abs(g.b.v + g.pb - g.a.v - g.pa)) }
    return Math.min(S.layerGapMax, Math.max(S.layerGap, 0.15 * m)) + Math.min(24, 2.5 * Math.sqrt(n))
  }
  const placeU = () => {
    for (let i = 0; i < L; i++) layerU[i] = i ? layerU[i - 1] + layerT[i - 1] / 2 + gapAfter(i - 1) + layerT[i] / 2 : layerT[0] / 2
    for (const v of items) v.u = layerU[v.rank]
  }
  const colL = (r: number) => layerU[r] - layerT[r] / 2
  const colR = (r: number) => layerU[r] + layerT[r] / 2

  step(12)
  const buildMs = now() - t0

  // 6 routing
  const xy = (u: number, v: number): [number, number] => (TB ? [v, u] : [u, v])
  const P = (u: number, v: number) => {
    const p = xy(u, v)
    return p[0].toFixed(1) + ' ' + p[1].toFixed(1)
  }
  const poly = (pts: number[][]) => pts.map((q) => { const p = xy(q[0], q[1]); return p[0].toFixed(1) + ',' + p[1].toFixed(1) }).join(' ')
  const tipGap = (n: LNode) => (n.boxed ? 0 : 3)
  interface Box { n: LNode | null; u0: number; u1: number; v0: number; v1: number }
  let obst: Box[][] = []
  let routeHits = 0, routeHeld = 0, routeSegs = 0
  const obstacles = () => {
    const M = S.clear
    obst = layers.map((layer) => {
      const out: Box[] = []
      for (const n of layer) {
        if (n.isDummy) continue
        out.push({ n, u0: n.u - n.hu - M, u1: n.u + n.hu + M, v0: n.v - n.hv - M, v1: n.v + n.hv + M })
        if (n.sched) out.push({ n: null, u0: n.u - n.sched.hu - M, u1: n.u + n.sched.hu + M, v0: n.v - n.extA - M, v1: n.v - n.hv })
      }
      return out
    })
  }
  // Liang-Barsky: does the segment a-b enter box B?
  const segHit = (au: number, av: number, bu: number, bv: number, B: Box) => {
    let t0 = 0, t1 = 1
    const clip = (p: number, q: number) => {
      if (p === 0) return q >= 0
      const r = q / p
      if (p < 0) {
        if (r > t1) return false
        if (r > t0) t0 = r
      } else {
        if (r < t0) return false
        if (r < t1) t1 = r
      }
      return true
    }
    const du = bu - au, dv = bv - av
    return clip(-du, au - B.u0) && clip(du, B.u1 - au) && clip(-dv, av - B.v0) && clip(dv, B.v1 - av)
  }
  type Pt = [number, number]
  const cubicHit = (a: Pt, c1: Pt, c2: Pt, b: Pt, ra: number, rb: number, skip1: LNode, skip2: LNode) => {
    const vmin = Math.min(a[1], c1[1], c2[1], b[1]), vmax = Math.max(a[1], c1[1], c2[1], b[1])
    let cand: Box[] | null = null
    for (let r = ra; r <= rb; r++) {
      for (const B of obst[r]) {
        if (B.n === skip1 || B.n === skip2) continue
        if (B.u1 < a[0] || B.u0 > b[0] || B.v1 < vmin || B.v0 > vmax) continue
        ;(cand ??= []).push(B)
      }
    }
    if (!cand) return false
    const N = Math.max(8, Math.ceil((b[0] - a[0] + vmax - vmin) / 4))
    let pu = a[0], pv = a[1]
    for (let i = 1; i <= N; i++) {
      const t = i / N, s = 1 - t, w0 = s * s * s, w1 = 3 * s * s * t, w2 = 3 * s * t * t, w3 = t * t * t
      const u = w0 * a[0] + w1 * c1[0] + w2 * c2[0] + w3 * b[0], v = w0 * a[1] + w1 * c1[1] + w2 * c2[1] + w3 * b[1]
      for (const B of cand) if (segHit(pu, pv, u, v, B)) return true
      pu = u
      pv = v
    }
    return false
  }
  interface Knot { u: number; v: number; r: number }
  // slope at a waypoint for a monotone cubic: zero at a turn, never steeper than the secants on either side
  const slope3 = (p0: Knot, p1: Knot, p2: Knot) => {
    const h0 = p1.u - p0.u, h1 = p2.u - p1.u
    if (!(h0 > 0) || !(h1 > 0)) return 0
    const s0 = (p1.v - p0.v) / h0, s1 = (p2.v - p1.v) / h1, p = (s0 * h1 + s1 * h0) / (h0 + h1)
    return (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0
  }
  const route = (e: LEdge): Omit<GeoEdge, 'e'> => {
    const ch = e.chain, sg = e.segs, A = ch[0] as LNode, Z = ch[ch.length - 1] as LNode
    const inh = e.type === 'inh', markL = inh ? S.barT : S.arrowL
    const v0 = A.v + sg[0].pa, vE = Z.v + sg[sg.length - 1].pb
    // the mark sits at the true target: the end of the chain, or its start when the arrow was turned round; a T-bar
    // stands a little off its box
    const gapT = (n: LNode) => tipGap(n) + (inh ? S.barGap : 0)
    const uS = A.u + A.hu + (e.rev ? gapT(A) : 0), uE = Z.u - Z.hu - (e.rev ? 0 : gapT(Z))
    const stubS = e.rev ? markL + S.stub : S.stub, stubE = e.rev ? S.stub : markL + S.stub
    const K: Knot[] = [{ u: uS + stubS, v: v0, r: A.rank }]
    for (let k = 1; k < ch.length - 1; k++) K.push({ u: ch[k].u, v: ch[k].v, r: ch[k].rank })
    K.push({ u: uE - stubE, v: vE, r: Z.rank })
    const n = K.length, m = new Float64Array(n), la = new Float64Array(n - 1), lb = new Float64Array(n - 1)
    routeSegs += n - 1
    for (let i = 1; i < n - 1; i++) m[i] = slope3(K[i - 1], K[i], K[i + 1])
    // Hermite to Bezier: handles a third of the way along; a plain S-bend (flat at both ends) takes half-way handles
    // for rounder shoulders. x and y (0 to 1) hold the curve's ends back to a straight run.
    const seg = (i: number, x: number, y: number): [Pt, Pt, Pt, Pt] => {
      const a = K[i], b = K[i + 1]
      const au = a.u + x * Math.max(0, colR(a.r) + S.clear - a.u), bu = b.u - y * Math.max(0, b.u - colL(b.r) + S.clear)
      const flat = !m[i] && !m[i + 1], h = (bu - au) * (flat ? 0.5 : 1 / 3)
      return [[au, a.v], [au + h, a.v + m[i] * h], [bu - h, b.v - m[i + 1] * h], [bu, b.v]]
    }
    const hit = (i: number, x: number, y: number) => {
      const q = seg(i, x, y)
      return cubicHit(q[0], q[1], q[2], q[3], K[i].r, K[i + 1].r, A, Z)
    }
    for (let pass = 0; pass < n + 2; pass++) {
      let changed = false
      for (let i = 0; i < n - 1; i++) {
        if (!(m[i] || m[i + 1]) || !hit(i, 0, 0)) continue
        const f = pass ? 0 : 0.5
        m[i] *= f
        m[i + 1] *= f
        changed = true
      }
      if (!changed) break
    }
    // a curve that still clips a box holds a straight run, as short as bisection can make it; holding both ends
    // fully leaves the bend in the empty gap, which is always clear
    for (let i = 0; i < n - 1; i++) {
      if (!hit(i, 0, 0)) continue
      routeHeld++
      const ok = (x: number, y: number) => !hit(i, x, y), mode = ok(0, 1) ? 2 : ok(1, 0) ? 1 : 3
      let lo = 0, hi = 1
      for (let it = 0; it < 7; it++) {
        const mid = (lo + hi) / 2
        if (ok(mode & 1 ? mid : 0, mode & 2 ? mid : 0)) hi = mid
        else lo = mid
      }
      la[i] = mode & 1 ? hi : 0
      lb[i] = mode & 2 ? hi : 0
      if (!ok(la[i], lb[i])) routeHits++
    }
    // the drawn line stops under its mark, so the arrowhead or bar sits on a straight end, square to the box
    let d = 'M' + P(e.rev ? uS + (inh ? markL / 2 : markL - 1) : uS, v0) + ' L' + P(K[0].u, K[0].v)
    for (let i = 0; i < n - 1; i++) {
      const q = seg(i, la[i], lb[i])
      if (q[0][0] > K[i].u + 0.01) d += ' L' + P(q[0][0], q[0][1])
      d += ' C' + P(q[1][0], q[1][1]) + ' ' + P(q[2][0], q[2][1]) + ' ' + P(q[3][0], q[3][1])
      if (q[3][0] < K[i + 1].u - 0.01) d += ' L' + P(K[i + 1].u, K[i + 1].v)
    }
    d += ' L' + P(e.rev ? uE : uE - (inh ? markL / 2 : markL - 1), vE)
    const at = e.rev ? { u: uS, v: v0, s: -1 } : { u: uE, v: vE, s: 1 }, bu = at.u - at.s * markL
    const pts = inh
      ? [[at.u, at.v - S.tbar], [at.u, at.v + S.tbar], [bu, at.v + S.tbar], [bu, at.v - S.tbar]]
      : [[at.u, at.v], [bu, at.v - S.arrowW], [bu, at.v + S.arrowW]]
    return { d, mark: { kind: inh ? 'tbar' : 'arrow', pts: poly(pts) }, long: ch.length }
  }

  const geometry = (): Geometry => {
    placeU()
    obstacles()
    routeHits = 0
    routeHeld = 0
    routeSegs = 0
    const g: Geometry = { nodes: [], scheds: [], edges: [], bounds: { x: 0, y: 0, w: 1, h: 1 }, hits: 0 }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    const grow = (cx: number, cy: number, w: number, h: number) => {
      x0 = Math.min(x0, cx - w / 2)
      x1 = Math.max(x1, cx + w / 2)
      y0 = Math.min(y0, cy - h / 2)
      y1 = Math.max(y1, cy + h / 2)
    }
    for (const n of core) {
      const [x, y] = xy(n.u, n.v)
      g.nodes.push({ n, x, y, w: n.w, h: n.h })
      grow(x, y, n.w, n.h)
      if (n.sched) {
        const sc = n.sched, sv = n.v - n.hv - S.annGap - sc.hv, top = n.v - n.hv
        const [sx, sy] = xy(n.u, sv)
        // the bar is a filled strip standing barGap off the box edge, so the T reads clearly at every zoom
        const b1 = top - S.barGap, b0 = b1 - S.barT
        const bar = [[n.u - S.tbar, b0], [n.u + S.tbar, b0], [n.u + S.tbar, b1], [n.u - S.tbar, b1]]
        g.scheds.push({ n, x: sx, y: sy, w: sc.w, h: sc.h, line: 'M' + P(n.u, sv + sc.hv) + ' L' + P(n.u, b0 + S.barT / 2), bar: poly(bar) })
        grow(sx, sy, sc.w, sc.h)
      }
    }
    for (const e of E) g.edges.push({ e, ...route(e) })
    if (Number.isFinite(x0)) g.bounds = { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) }
    g.hits = routeHits
    return g
  }

  // check: every pair of neighbours in a layer keeps its full spacing (so no line runs through a box)
  const check = () => {
    let bad = 0
    for (const layer of layers) for (let k = 1; k < layer.length; k++) if (layer[k].v - layer[k - 1].v < sep(layer[k - 1], layer[k]) - 0.5) bad++
    return bad
  }

  // tracing: what leads to a node and what follows it, along the flow (arrows turned round for loops are left out)
  const trace = (id: string): Trace | null => {
    const start = byId.get(id)
    if (!start) return null
    const node = start.host ?? start
    const fw = new Map<LNode, LNode[]>(core.map((n) => [n, []]))
    const bw = new Map<LNode, LNode[]>(core.map((n) => [n, []]))
    for (const e of E) {
      if (!e.rev) {
        fw.get(e.S)!.push(e.T)
        bw.get(e.T)!.push(e.S)
      }
    }
    const walk = (m: Map<LNode, LNode[]>) => {
      const out = new Set<LNode>(), st = [node]
      while (st.length) {
        const v = st.pop()!
        for (const w of m.get(v)!) {
          if (!out.has(w) && w !== node) {
            out.add(w)
            st.push(w)
          }
        }
      }
      return out
    }
    return { node, up: walk(bw), down: walk(fw) }
  }

  return {
    TB, nodes, core, E, layers, L, dummyCount, byId, buildMs,
    loops: E.filter((e) => e.rev).length,
    drugCount: nodes.filter((n) => n.host).length,
    step, settle, geometry, check, trace, crossings,
    hits: () => routeHits,
    held: () => ({ held: routeHeld, of: routeSegs }),
    setAir: (f: number) => { air = f },
    getAir: () => air,
  }
}
