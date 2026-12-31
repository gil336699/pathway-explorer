// The drawing: an SVG the engine's geometry is written into, plus pointer and keyboard handling and a small overview
// map. Plain TypeScript, so React only re-renders the panels around it; the SVG is updated in place.

import { wheelAction, wheelFactor } from './wheel'
import { layout, S, type Dir, type LNode, type Model, type Trace } from '../graph/layout'
import type { Measure } from '../graph/measure'
import type { Graph } from '../graph/parse'
import { easeEdges, pickCorner } from './frame'

export type DirMode = 'auto' | Dir

export interface Rect { x: number; y: number; w: number; h: number }

export interface ViewCallbacks {
  /** a box is hovered or focused (rect in the host's coordinates), or nothing is */
  onHover(id: string | null, rect: Rect | null, by: 'pointer' | 'keyboard' | null): void
  /** a box was chosen (by pointer or keyboard), or the paper was clicked (null) */
  onSelect(id: string | null, by: 'pointer' | 'keyboard'): void
  /** a short hint, for a gesture that did something else than the user may have wanted */
  onHint(text: string): void
  /** the view moved or the layout changed (for the panels that show the flow) */
  onChange?(): void
  /** the reader clicked or dragged in the drawing: from now the wheel zooms (until disengage) */
  onEngage?(): void
}

const NS = 'http://www.w3.org/2000/svg'
const PAD = 24
/** the least zoom at which box labels read (13 px type at 0.85 is 11 px on screen) */
export const READABLE = 0.85

let uid = 0

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs) e.setAttribute(k, String(attrs[k]))
  if (parent) parent.appendChild(e)
  return e
}

export const kindName = (n: { kind: string }) =>
  n.kind === 'drug' ? 'treatment' : n.kind === 'mol' ? 'protein' : n.kind === 'hub' ? 'key step' : 'process'

export interface KindSource { id: string; label: string; kind: string }

/** the drawing with its arrows running ("Hold it back"): what is reached, what runs, and what a finger may hold */
export interface Live {
  /** a step reached so far */
  on(id: string): boolean
  /** an arrow something runs along now */
  runs(s: string, t: string): boolean
  /** an arrow a held treatment closes */
  shut(s: string, t: string): boolean
  /** a treatment's row that can be held, and whether it is */
  canHold(row: string): boolean
  isHeld(row: string): boolean
  /** a finger or the mouse button goes down on a row (its pointer), or up again */
  onPress(row: string | null, pointer: number): void
  /** Enter on a row: hold it, or let it go */
  onToggle(row: string): void
}

interface EdgeDom { e: Model['E'][number]; g: SVGGElement; halo: SVGPathElement; ln: SVGPathElement; mk: SVGPolygonElement; red: boolean }

export class DrawingView {
  readonly svg: SVGSVGElement
  /** what a box is, for its accessible name; the app sets it to read the box texts */
  kindOf: (n: KindSource) => string = kindName
  /** px at the bottom of the drawing covered by a phone's detail sheet: framing a path keeps out from under it */
  inset = 0
  /** room kept clear at the top of the drawing (the Explore button on a touch screen in the lab's page) */
  top = 0
  private world: SVGGElement
  private content: SVGGElement
  private gE: SVGGElement
  private gS: SVGGElement
  private gN: SVGGElement
  private mini: SVGSVGElement
  private miniView: SVGRectElement
  private miniContent: SVGGElement
  /** the node rects of the last layout, in drawing units, for placing the overview map */
  private geoNodes: { n: LNode; x: number; y: number; w: number; h: number }[] = []
  /** every box drawn, the treatment tables included, by centre and size: what the view's edges and the map should spare */
  private geoParts: { n: LNode; x: number; y: number; w: number; h: number }[] = []
  /** the overview map has been placed once, so later moves keep its corner unless another is clearly better */
  private miniPlaced = false
  model: Model | null = null
  private graph: Graph | null = null
  private dirMode: DirMode = 'auto'
  private nodeDom = new Map<string, SVGGElement>()
  private rowDom = new Map<string, SVGGElement>()
  private edgeDom: EdgeDom[] = []
  private z: EdgeDom[] = []
  bounds = { x: 0, y: 0, w: 1, h: 1 }
  k = 1
  private tx = 0
  private ty = 0
  /** true until the user pans or zooms; then resizes keep their view */
  autoView = true
  sel: string | null = null
  trace: Trace | null = null
  private ro: ResizeObserver
  private lastSize = { w: 0, h: 0 }
  private raf = 0
  private ptrs = new Map<number, { x: number; y: number }>()
  private gest: { type: 'pan' | 'pinch' | 'tap' | 'mini' | 'none'; p0?: { x: number; y: number }; tx?: number; ty?: number; d?: number; id?: string | null; moved?: boolean } | null = null
  private host: HTMLElement
  private cb: ViewCallbacks
  private measure: Measure
  /** on a page that holds the drawing (an embed not filling the screen): one finger and the wheel go to the page */
  private inPage: boolean
  /** the reader clicked or dragged in the drawing, so the wheel zooms until the pointer leaves the explorer */
  private engaged = false
  private hinted = false
  private offDoc: (() => void) | null = null
  /** what a one-finger drag on the drawing says when it scrolled the page instead */
  touchHint = 'Use two fingers to move the drawing'
  private hoverId: string | null = null
  private live: Live | null = null
  /** the view and flow to come back to when the running stops */
  private before: { k: number; tx: number; ty: number; auto: boolean; dir: Dir; mode: DirMode; w: number; h: number; sel: string | null } | null = null
  private gD: SVGGElement
  private dots: { c: SVGCircleElement; pts: { x: number; y: number }[]; d: EdgeDom }[] = []
  private dotRaf = 0
  private roving: string | null = null

  constructor(host: HTMLElement, cb: ViewCallbacks, measure: Measure, embedded: boolean) {
    this.host = host
    this.cb = cb
    this.measure = measure
    this.inPage = embedded
    const id = 'pe-content-' + ++uid
    this.svg = el('svg', { class: 'drawing', tabindex: -1, role: 'application', 'aria-roledescription': 'pathway drawing', 'aria-label': 'Pathway drawing. Arrow keys move between boxes: right follows the flow, left goes back, up and down move across. Enter chooses a box.' })
    this.svg.classList.toggle('two-finger', embedded)
    this.world = el('g', { class: 'world' }, this.svg)
    this.content = el('g', { id }, this.world)
    this.gE = el('g', { class: 'edges' }, this.content)
    this.gD = el('g', { class: 'dots' }, this.content)
    this.gS = el('g', { class: 'scheds' }, this.content)
    this.gN = el('g', { class: 'nodes' }, this.content)
    host.appendChild(this.svg)
    // the overview map: the same drawing again, small, with the part on screen outlined
    this.mini = el('svg', { class: 'minimap', tabindex: -1, 'aria-hidden': 'true' })
    el('rect', { class: 'mini-paper', x: -1e5, y: -1e5, width: 2e5, height: 2e5 }, this.mini)
    this.miniContent = el('g', { class: 'mini-content' }, this.mini)
    this.miniView = el('rect', { class: 'mini-view' }, this.mini)
    host.appendChild(this.mini)
    this.bind()
    this.ro = new ResizeObserver(() => this.schedule())
    this.ro.observe(host)
  }

  destroy() {
    this.ro.disconnect()
    this.offDoc?.()
    cancelAnimationFrame(this.raf)
    cancelAnimationFrame(this.dotRaf)
    this.svg.remove()
    this.mini.remove()
  }

  /** false while an embed fills the screen (Explore): one finger moves the drawing and the wheel zooms, as on its own page */
  setInPage(on: boolean) {
    this.inPage = on
    this.svg.classList.toggle('two-finger', on)
  }

  private engage() {
    if (this.engaged) return
    this.engaged = true
    this.cb.onEngage?.()
  }

  /** the pointer is outside the explorer: the wheel goes back to the page */
  disengage() {
    this.engaged = false
    this.hinted = false
  }

  get dir(): Dir {
    return this.model?.TB ? 'TB' : 'LR'
  }

  /** the drawing area in px; a hidden pane measures 0, so judge by a typical size instead */
  room() {
    const R = this.host.getBoundingClientRect()
    return R.width < 80 || R.height < 80 ? { width: 1000, height: 640, real: false } : { width: R.width, height: R.height, real: true }
  }

  setGraph(graph: Graph, dirMode: DirMode) {
    this.graph = graph
    this.dirMode = dirMode
    this.build(true)
  }

  setDirMode(dirMode: DirMode) {
    if (dirMode === this.dirMode) return
    this.dirMode = dirMode
    this.build(true)
  }

  private fitScale(m: Model) {
    const b = m.geometry().bounds, R = this.room()
    return Math.min((R.width - 2 * PAD) / b.w, (R.height - (this.live ? this.inset : 0) - 2 * PAD) / b.h)
  }

  // spare room across the flow becomes wider gaps between nodes and lines (two rounds, at most 2.4 times)
  private spread(m: Model) {
    const R = this.room()
    for (let round = 0; round < 2; round++) {
      const b = m.geometry().bounds, W = R.width - 2 * PAD, H = R.height - 2 * PAD
      let ratio = 1
      if (!m.TB && W / b.w < H / b.h) ratio = (b.w * H) / W / b.h
      if (m.TB && H / b.h < W / b.w) ratio = (b.h * W) / H / b.w
      const air = m.getAir(), f = Math.min(2.4, air * Math.pow(Math.max(1, ratio), 0.85))
      if (f / air < 1.05) break
      m.setAir(f)
      m.settle()
    }
  }

  private make(dir: Dir) {
    const m = layout(this.graph!, { dir, measure: this.measure })
    m.settle()
    return m
  }

  /** lays the graph out; Auto picks the flow that fits the drawing area at the larger scale, keeping the current
   * flow unless the other is clearly better, so a window near the balance point doesn't flip back and forth. On a
   * landscape area it starts from the figure's own left-to-right reading unless Down is clearly (20 %) bigger. */
  build(fresh = false, prefer?: Dir) {
    if (!this.graph) return
    let m: Model
    if (this.dirMode === 'auto' && prefer) m = this.make(prefer)
    else if (this.dirMode === 'auto') {
      const a = this.make('LR'), b = this.make('TB')
      const sa = this.fitScale(a), sb = this.fitScale(b)
      const cur = fresh || !this.model ? null : this.dir
      const R = this.room()
      const bias = cur === 'TB' ? 1 / 1.15 : cur === 'LR' ? 1.15 : R.width > R.height ? 1.2 : 1.05
      m = sb > sa * bias ? b : a
    } else m = this.make(this.dirMode)
    this.spread(m)
    // a view moved by hand means nothing on a drawing turned the other way
    const flipped = !!this.model && this.model.TB !== m.TB
    this.model = m
    const R = this.room()
    this.lastSize = { w: R.width, h: R.height }
    this.svg.setAttribute('aria-label', m.TB
      ? 'Pathway drawing, flowing down. Arrow keys move between boxes: down follows the flow, up goes back, left and right move across. Enter chooses a box.'
      : 'Pathway drawing, flowing right. Arrow keys move between boxes: right follows the flow, left goes back, up and down move across. Enter chooses a box.')
    // the boxes are made afresh: keep keyboard focus on the same box
    const active = document.activeElement
    const focusId = active && this.svg.contains(active) ? active.closest('[data-id]')?.getAttribute('data-id') : null
    this.makeDom()
    this.render()
    this.applyTrace()
    if (this.live) this.fit()
    else if (fresh || this.autoView || flipped) this.home()
    else this.setView()
    if (focusId) this.focusBox(focusId)
    this.cb.onChange?.()
  }

  private schedule() {
    cancelAnimationFrame(this.raf)
    this.raf = requestAnimationFrame(() => {
      const R = this.room()
      if (!R.real) return
      const changed = Math.abs(R.width - this.lastSize.w) > 40 || Math.abs(R.height - this.lastSize.h) > 40
      if (changed && this.graph) this.build()
      else if (this.live) this.fit()
      else if (this.autoView) this.home()
      else this.setView()
    })
  }

  private makeDom() {
    const m = this.model!
    this.gE.textContent = ''
    this.gS.textContent = ''
    this.gN.textContent = ''
    this.nodeDom.clear()
    this.rowDom.clear()
    this.edgeDom = []
    for (const e of m.E) {
      const red = e.type === 'inh' && e.S.kind === 'drug'
      const g = el('g', { class: 'e' + (e.rev ? ' loop' : '') + (red ? ' red' : '') + (e.type === 'inh' ? ' inh' : '') }, this.gE)
      const halo = el('path', { class: 'halo' }, g), ln = el('path', { class: 'ln' }, g), mk = el('polygon', { class: 'mk' }, g)
      this.edgeDom.push({ e, g, halo, ln, mk, red })
    }
    // drawing order, back to front: dashed loop lines, then long lines, then short ones, and drug lines on top
    this.z = this.edgeDom.slice().sort((a, b) => Number(b.e.rev) - Number(a.e.rev) || Number(a.red) - Number(b.red) || b.e.chain.length - a.e.chain.length || a.e.i - b.e.i)
    for (const d of this.z) this.gE.appendChild(d.g)
    for (const n of m.core) {
      const g = el('g', { class: 'n ' + n.kind, 'data-id': n.id, tabindex: -1, role: 'button', 'aria-label': this.ariaLabel(n) }, this.gN)
      // an invisible rim, a fixed number of screen pixels wide, makes small boxes easy to hit at any zoom
      el('rect', { class: 'hit', x: -n.w / 2, y: -n.h / 2, width: n.w, height: n.h }, g)
      el('rect', { class: 'box', x: -n.w / 2, y: -n.h / 2, width: n.w, height: n.h }, g)
      const ch = n.lines.length * S.lh + S.subLh * n.subLines.length, top = -ch / 2
      // each line ends in a space (not drawn: SVG drops a text's trailing space), so the box's text reads as words
      // ("Microglia activation", not "Microgliaactivation") and matches its accessible name
      n.lines.forEach((line, i) => {
        const t = el('text', { class: 'nm', x: 0, y: (top + S.lh / 2 + i * S.lh).toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g)
        t.textContent = line + ' '
      })
      n.subLines.forEach((line, j) => {
        const t = el('text', { class: 'sub', x: 0, y: (top + n.lines.length * S.lh + S.subLh / 2 + j * S.subLh).toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g)
        t.textContent = line + ' '
      })
      this.nodeDom.set(n.id, g)
      if (n.sched) {
        const sc = n.sched
        const sg = el('g', { class: 'sc', 'data-host': n.id }, this.gS)
        el('path', { class: 'rule' }, sg)
        el('polygon', { class: 'bar' }, sg)
        const box = el('g', { class: 'tbl' }, sg)
        el('rect', { class: 'frame', x: -sc.w / 2, y: -sc.h / 2, width: sc.w, height: sc.h }, box)
        sc.rows.forEach((row, ri) => {
          const y0 = -sc.h / 2 + row.top
          const drug = m.byId.get(row.id)!
          const rg = el('g', { class: 'row', 'data-id': row.id, tabindex: -1, role: 'button', 'aria-label': this.ariaLabel(drug) }, box)
          el('rect', { class: 'hit', x: -sc.w / 2, y: y0, width: sc.w, height: row.h }, rg)
          if (ri) el('path', { class: 'rule', d: `M${-sc.w / 2} ${y0} H${sc.w / 2}` }, rg)
          row.lines.forEach((line, i) => {
            const t = el('text', { x: 0, y: (y0 + S.padY + S.lh / 2 + i * S.lh).toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, rg)
            t.textContent = line + ' '
          })
          this.rowDom.set(row.id, rg)
        })
      }
    }
    // one Tab stop into the drawing: the chosen box, or the first box of the flow
    const first = this.sel && this.elementFor(this.sel) ? this.sel : this.firstId()
    this.setRoving(first)
  }

  private firstId(): string | null {
    const layer0 = this.model?.layers[0]?.filter((v): v is LNode => !v.isDummy) ?? []
    return layer0[0]?.id ?? this.model?.core[0]?.id ?? null
  }

  private setRoving(id: string | null) {
    if (this.roving) this.elementFor(this.roving)?.setAttribute('tabindex', '-1')
    this.roving = id
    if (id) this.elementFor(id)?.setAttribute('tabindex', '0')
  }

  private ariaLabel(n: LNode) {
    const reg = n.reg === 'up' ? ', raised' : n.reg === 'down' ? ', lowered' : ''
    const host = n.host ? `, acts on ${n.host.label}` : ''
    return `${n.label}${n.sub ? ' ' + n.sub : ''}, ${this.kindOf(n)}${reg}${host}`
  }

  private render() {
    const geo = this.model!.geometry()
    for (const q of geo.nodes) this.nodeDom.get(q.n.id)!.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`)
    for (const q of geo.scheds) {
      const sg = this.gS.querySelector(`[data-host="${CSS.escape(q.n.id)}"]`)!
      sg.querySelector('.tbl')!.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`)
      sg.querySelector(':scope > .rule')!.setAttribute('d', q.line)
      sg.querySelector('.bar')!.setAttribute('points', q.bar)
    }
    geo.edges.forEach((q, i) => {
      const d = this.edgeDom[i]
      d.halo.setAttribute('d', q.d)
      d.ln.setAttribute('d', q.d)
      d.mk.setAttribute('points', q.mark.pts)
    })
    this.bounds = geo.bounds
    this.geoNodes = geo.nodes.map((q) => ({ n: q.n, x: q.x, y: q.y, w: q.w, h: q.h }))
    this.geoParts = [...this.geoNodes, ...geo.scheds.map((q) => ({ n: q.n, x: q.x, y: q.y, w: q.w, h: q.h }))]
    this.refreshMini()
    const b = geo.bounds, p = 8
    this.mini.setAttribute('viewBox', `${b.x - p} ${b.y - p} ${b.w + 2 * p} ${b.h + 2 * p}`)
    // small, so it hides as little of the drawing as it can: about 100 px across
    const mw = Math.min(140, Math.max(96, 100 * Math.sqrt(b.w / b.h)))
    const mh = Math.min(100, (mw * (b.h + 2 * p)) / (b.w + 2 * p))
    this.mini.style.width = (mh < 100 ? mw : (100 * (b.w + 2 * p)) / (b.h + 2 * p)).toFixed(0) + 'px'
    this.mini.style.height = mh.toFixed(0) + 'px'
  }

  private setView() {
    this.world.setAttribute('transform', `translate(${this.tx.toFixed(1)} ${this.ty.toFixed(1)}) scale(${this.k.toFixed(4)})`)
    // the halo that cuts a crossing line is 7 screen px, narrower when zoomed out so it never eats a neighbour
    this.svg.style.setProperty('--halo', Math.min(7, 8.5 * this.k).toFixed(2) + 'px')
    this.svg.style.setProperty('--k', this.k.toFixed(4))
    // the overview map shows only while part of the drawing is off screen
    const R = this.room(), b = this.bounds
    const x0 = -this.tx / this.k, y0 = -this.ty / this.k, w = R.width / this.k, h = R.height / this.k
    const all = x0 <= b.x + 2 && y0 <= b.y + 2 && x0 + w >= b.x + b.w - 2 && y0 + h >= b.y + b.h - 2
    const show = !all && R.width >= 420
    this.mini.classList.toggle('show', show)
    if (show && this.gest?.type !== 'mini') this.placeMini(R)
    this.miniView.setAttribute('x', x0.toFixed(1))
    this.miniView.setAttribute('y', y0.toFixed(1))
    this.miniView.setAttribute('width', w.toFixed(1))
    this.miniView.setAttribute('height', h.toFixed(1))
    if (this.hoverId) this.emitHover(this.hoverId, null)
    this.cb.onChange?.()
  }

  /** puts the overview map in the corner that covers least of what matters: the traced path if there is one, else
   * any box */
  private placeMini(R: { width: number; height: number }) {
    const mw = parseFloat(this.mini.style.width) || 160, mh = parseFloat(this.mini.style.height) || 100
    const tr = this.trace
    const want = tr ? this.geoParts.filter((q) => q.n === tr.node || tr.up.has(q.n) || tr.down.has(q.n)) : this.geoParts
    const k = this.k
    const boxes = want.map((q) => ({ x: this.tx + q.x * k, y: this.ty + q.y * k, hw: (q.w * k) / 2, hh: (q.h * k) / 2, w: tr && q.n === tr.node ? 10 : 1 }))
    const cur = this.mini.classList.contains('top') ? (this.mini.classList.contains('left') ? 'tl' : 'tr') : this.mini.classList.contains('left') ? 'bl' : 'br'
    const c = pickCorner(boxes, R, mw, mh, this.miniPlaced ? cur : undefined)
    this.miniPlaced = true
    this.mini.classList.toggle('left', c === 'bl' || c === 'tl')
    this.mini.classList.toggle('top', c === 'tr' || c === 'tl')
  }

  /** the scale at which the whole drawing fits */
  fitK() {
    const b = this.bounds, R = this.room()
    return Math.min((R.width - 2 * PAD) / b.w, (R.height - 2 * PAD) / b.h, 1.6)
  }

  /** the whole drawing, however small */
  fit() {
    const b = this.bounds, R = this.room()
    // with the arrows running, a phone's sheet of treatments stays up: fit the drawing above it
    const H = this.live ? Math.max(80, R.height - this.inset) : R.height
    const pad = this.live && R.width < 720 ? 8 : PAD
    this.k = this.live ? Math.min((R.width - 2 * pad) / b.w, (H - 2 * pad) / b.h, 1.6) : this.fitK()
    this.tx = R.width / 2 - (b.x + b.w / 2) * this.k
    this.ty = H / 2 - (b.y + b.h / 2) * this.k
    this.autoView = false
    this.setView()
  }

  /** fits the drawing above something that covers its bottom `px` */
  fitAbove(px: number) {
    this.inset = px
    this.fit()
  }

  /** the opening view: the whole drawing if it reads; otherwise readable, starting where the flow starts, or on
   * the chosen box's path */
  home() {
    const b = this.bounds, R = this.room()
    const fk = this.fitK()
    if (fk >= READABLE * 0.94) {
      this.k = fk
      this.tx = R.width / 2 - (b.x + b.w / 2) * this.k
      this.ty = R.height / 2 - (b.y + b.h / 2) * this.k
    } else if (this.sel && this.revealPath(true)) {
      return
    } else {
      this.k = READABLE
      const m = this.model!
      // centre across the flow on the busiest key step, and start at the flow's beginning
      const hub = m.core.filter((n) => n.kind === 'hub').sort((x, y) => y.up.length + y.dn.length - (x.up.length + x.dn.length))[0]
      const geo = hub ? m.geometry().nodes.find((q) => q.n === hub) : null
      if (m.TB) {
        this.ty = PAD + this.top - b.y * this.k
        this.tx = R.width / 2 - (geo ? geo.x : b.x + b.w / 2) * this.k
      } else {
        this.tx = PAD - b.x * this.k
        this.ty = R.height / 2 - (geo ? geo.y : b.y + b.h / 2) * this.k
      }
      this.clamp()
      // then let the side edges fall between boxes, not through them
      const lim = this.range(), k = this.k, H = R.height - this.inset
      const seen = this.geoParts.filter((q) => m.TB
        ? this.ty + (q.y + q.h / 2) * k > 0 && this.ty + (q.y - q.h / 2) * k < H
        : this.tx + (q.x + q.w / 2) * k > 0 && this.tx + (q.x - q.w / 2) * k < R.width)
      if (m.TB) this.tx = easeEdges(seen.map((q) => ({ lo: q.x - q.w / 2, hi: q.x + q.w / 2 })), k, this.tx, R.width, { min: lim.minTx, max: lim.maxTx })
      else this.ty = easeEdges(seen.map((q) => ({ lo: q.y - q.h / 2, hi: q.y + q.h / 2 })), k, this.ty, H, { min: lim.minTy, max: lim.maxTy })
    }
    this.autoView = true
    this.setView()
  }

  /** how far the view may move at the current scale before the drawing leaves its padding */
  private range() {
    const R = this.room(), b = this.bounds, k = this.k
    return {
      minTx: R.width - PAD - (b.x + b.w) * k, maxTx: PAD - b.x * k,
      minTy: R.height - this.inset - PAD - (b.y + b.h) * k, maxTy: PAD + this.top - b.y * k,
    }
  }

  /** keeps some of the drawing on screen */
  private clamp() {
    const { minTx, maxTx, minTy, maxTy } = this.range()
    this.tx = minTx > maxTx ? (minTx + maxTx) / 2 : Math.min(maxTx, Math.max(minTx, this.tx))
    this.ty = minTy > maxTy ? (minTy + maxTy) / 2 : Math.min(maxTy, Math.max(minTy, this.ty))
  }

  zoomAt(f: number, cx?: number, cy?: number) {
    const R = this.room()
    const x = cx ?? R.width / 2, y = cy ?? R.height / 2
    const k = Math.max(Math.min(0.1, this.fitK()), Math.min(4, this.k * f))
    f = k / this.k
    this.tx = x - (x - this.tx) * f
    this.ty = y - (y - this.ty) * f
    this.k = k
    this.clamp()
    this.autoView = false
    this.setView()
  }

  /**
   * frames the chosen box's traced path if it reads at that size, else centres the box at a readable zoom. `force`
   * (the Frame button) frames the whole path even when its lettering comes out small: the reader asked to see it all.
   */
  revealPath(frame = false, force = false): boolean {
    const m = this.model, tr = this.trace
    if (!m || !tr) return false
    const ids = new Set<LNode>([tr.node, ...tr.up, ...tr.down])
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    let at: { x: number; y: number } | null = null
    for (const q of m.geometry().nodes) {
      if (!ids.has(q.n)) continue
      x0 = Math.min(x0, q.x - q.w / 2); x1 = Math.max(x1, q.x + q.w / 2)
      y0 = Math.min(y0, q.y - q.h / 2); y1 = Math.max(y1, q.y + q.h / 2)
      if (q.n === tr.node) at = { x: q.x, y: q.y }
    }
    if (!at) return false
    // the part of the drawing not under a phone's detail sheet
    const R0 = this.room(), R = { width: R0.width, height: Math.max(80, R0.height - this.inset) }
    const kPath = Math.min((R.width - 2 * PAD) / (x1 - x0), (R.height - 2 * PAD) / (y1 - y0), 1.4)
    const fk = this.fitK()
    if (fk >= READABLE * 0.94 && !frame) {
      // the whole drawing reads: keep it whole, so the faded rest gives context
      this.k = fk
      this.tx = R.width / 2 - (this.bounds.x + this.bounds.w / 2) * this.k
      this.ty = R.height / 2 - (this.bounds.y + this.bounds.h / 2) * this.k
    } else if (kPath >= READABLE * 0.94 || force) {
      this.k = Math.max(kPath, Math.min(0.1, fk))
      this.tx = R.width / 2 - ((x0 + x1) / 2) * this.k
      this.ty = R.height / 2 - ((y0 + y1) / 2) * this.k
    } else {
      this.k = Math.max(READABLE, Math.min(this.k, 1.2))
      this.tx = R.width / 2 - at.x * this.k
      this.ty = R.height / 2 - at.y * this.k
    }
    this.clamp()
    this.autoView = true
    this.setView()
    return true
  }

  setSelection(id: string | null) {
    this.sel = id
    this.applyTrace()
    if (id && this.elementFor(id)) this.setRoving(id)
  }

  /** keeps the view and the flow as they are now, for comeBack */
  remember() {
    const R = this.room()
    this.before = { k: this.k, tx: this.tx, ty: this.ty, auto: this.autoView, dir: this.dir, mode: this.dirMode, w: R.width, h: R.height, sel: this.sel }
  }

  /** runs the drawing's arrows, or (null) stops them; comeBack then puts the drawing back */
  setLive(live: Live | null) {
    this.live = live
    if (live) {
      this.hover(null, 'pointer')
      this.build()
      return
    }
    cancelAnimationFrame(this.dotRaf)
    this.dots = []
    this.gD.textContent = ''
    this.svg.classList.remove('live')
  }

  /** the view, the flow and the traced path from before the arrows ran; a box chosen meanwhile is brought into view */
  comeBack() {
    const b = this.before, R = this.room()
    this.before = null
    if (!b || b.mode !== this.dirMode || b.w !== R.width || b.h !== R.height) {
      this.build(true)
      if (this.sel !== b?.sel) this.revealPath()
      return
    }
    this.build(true, b.dir)
    if (this.sel !== b.sel) {
      this.revealPath()
      return
    }
    this.k = b.k
    this.tx = b.tx
    this.ty = b.ty
    this.autoView = b.auto
    this.setView()
  }

  /** draws what is reached and held now; the running calls it at every step */
  applyLive() {
    const m = this.model, l = this.live
    if (!m || !l) return
    this.svg.classList.add('live', 'tracing')
    for (const [id, g] of this.nodeDom) {
      g.classList.toggle('dim', !l.on(id))
      g.classList.remove('sel')
      g.setAttribute('aria-pressed', 'false')
    }
    for (const [id, g] of this.rowDom) {
      const can = l.canHold(id), held = can && l.isHeld(id)
      g.classList.toggle('dim', !can)
      g.classList.toggle('sel', held)
      g.setAttribute('aria-pressed', String(held))
    }
    for (const sg of this.gS.querySelectorAll<SVGGElement>('.sc')) {
      const rows = [...sg.querySelectorAll<SVGGElement>('.row')].map((x) => x.dataset.id!)
      sg.classList.toggle('dim', !rows.some((x) => l.canHold(x)))
      sg.classList.toggle('held', rows.some((x) => l.canHold(x) && l.isHeld(x)))
    }
    for (const d of this.edgeDom) {
      const on = l.runs(d.e.s, d.e.t), was = d.g.classList.contains('lit')
      d.g.classList.toggle('dim', !on)
      d.g.classList.toggle('lit', on)
      d.g.classList.toggle('shut', !on && l.on(d.e.s) && l.shut(d.e.s, d.e.t))
      // a line that starts to run comes forward, so its halo cuts the faded ones
      if (on && !was) this.gE.appendChild(d.g)
    }
    this.refreshMini()
  }

  /** a dot on every arrow, seen only while something runs along it: the running never rests. None under reduced motion */
  private makeDots() {
    cancelAnimationFrame(this.dotRaf)
    this.gD.textContent = ''
    this.dots = []
    if (!this.live || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    for (const d of this.edgeDom) {
      if (d.red) continue
      const len = d.ln.getTotalLength(), n = Math.max(2, Math.ceil(len / 6))
      const pts = Array.from({ length: n + 1 }, (_, i) => d.ln.getPointAtLength((len * i) / n))
      this.dots.push({ c: el('circle', { class: 'dot', r: 1, visibility: 'hidden' }, this.gD), pts: pts.map((p) => ({ x: p.x, y: p.y })), d })
    }
    const tick = (t: number) => {
      const r = (Math.max(1.4, Math.min(2.6, 5 * this.k)) / this.k).toFixed(2)
      for (const [i, q] of this.dots.entries()) {
        const on = q.d.g.classList.contains('lit')
        q.c.setAttribute('visibility', on ? 'visible' : 'hidden')
        if (!on) continue
        const f = ((t / 1700 + i * 0.37) % 1) * (q.pts.length - 1), a = q.pts[Math.floor(f)], b = q.pts[Math.min(q.pts.length - 1, Math.floor(f) + 1)], w = f % 1
        q.c.setAttribute('cx', (a.x + (b.x - a.x) * w).toFixed(1))
        q.c.setAttribute('cy', (a.y + (b.y - a.y) * w).toFixed(1))
        q.c.setAttribute('r', r)
      }
      this.dotRaf = requestAnimationFrame(tick)
    }
    this.dotRaf = requestAnimationFrame(tick)
  }

  private applyTrace() {
    const m = this.model
    if (!m) return
    const tr = this.sel ? m.trace(this.sel) : null
    this.trace = tr
    if (this.live) {
      this.makeDots()
      this.applyLive()
      return
    }
    const inSet = (n: LNode) => !tr || n === tr.node || tr.up.has(n) || tr.down.has(n)
    const upOr = (n: LNode) => !!tr && (n === tr.node || tr.up.has(n))
    const downOr = (n: LNode) => !!tr && (n === tr.node || tr.down.has(n))
    const selNode = this.sel ? m.byId.get(this.sel) : undefined
    for (const [id, g] of this.nodeDom) {
      const n = m.byId.get(id)!
      g.classList.toggle('dim', !inSet(n))
      g.classList.toggle('sel', !!tr && n === tr.node && !selNode?.host)
      g.setAttribute('aria-pressed', String(!!tr && n === tr.node && !selNode?.host))
    }
    for (const [id, g] of this.rowDom) {
      const d = m.byId.get(id)!
      g.classList.toggle('dim', !!tr && !inSet(d.host!))
      g.classList.toggle('sel', id === this.sel)
      g.setAttribute('aria-pressed', String(id === this.sel))
    }
    for (const sg of this.gS.querySelectorAll<SVGGElement>('.sc')) {
      const host = m.byId.get(sg.dataset.host!)!
      sg.classList.toggle('dim', !inSet(host))
    }
    for (const d of this.edgeDom) {
      const e = d.e
      const on = !tr || (e.rev ? inSet(e.S) && inSet(e.T) : (upOr(e.S) && upOr(e.T)) || (downOr(e.S) && downOr(e.T)))
      d.g.classList.toggle('dim', !on)
      d.g.classList.toggle('lit', !!tr && on)
    }
    // traced lines come to the front, so their halos cut the faded ones and never the other way round
    const lit = (d: EdgeDom) => !d.g.classList.contains('dim')
    for (const d of tr ? this.z.filter((d) => !lit(d)).concat(this.z.filter(lit)) : this.z) this.gE.appendChild(d.g)
    this.svg.classList.toggle('tracing', !!tr)
    this.refreshMini()
  }

  /** the overview map's copy of the drawing: lines and boxes only, with nothing focusable or named in it */
  private refreshMini() {
    const c = this.content.cloneNode(true) as SVGGElement
    c.removeAttribute('id')
    for (const t of c.querySelectorAll('text, .hit, .halo')) t.remove()
    for (const e of c.querySelectorAll('[tabindex], [role], [aria-label], [aria-pressed], [data-id]')) {
      for (const a of ['tabindex', 'role', 'aria-label', 'aria-pressed', 'data-id']) e.removeAttribute(a)
    }
    this.miniContent.replaceChildren(...c.childNodes)
  }

  /** the element for a box or drug row */
  elementFor(id: string): SVGGElement | undefined {
    return this.nodeDom.get(id) ?? this.rowDom.get(id)
  }

  /** screen rect of a box, in the host's coordinates */
  rectOf(id: string): Rect | null {
    const g = this.elementFor(id)
    if (!g) return null
    const box = g.querySelector('.box, .hit') as SVGGraphicsElement | null
    const r = (box ?? g).getBoundingClientRect(), H = this.host.getBoundingClientRect()
    return { x: r.left - H.left, y: r.top - H.top, w: r.width, h: r.height }
  }

  private emitHover(id: string, by: 'pointer' | 'keyboard' | null) {
    const r = this.rectOf(id)
    if (r) this.cb.onHover(id, r, by)
  }

  private hover(id: string | null, by: 'pointer' | 'keyboard') {
    // while the arrows run, a note would cover them
    if (this.live) id = null
    if (id === this.hoverId) return
    this.hoverId = id
    if (id) this.emitHover(id, by)
    else this.cb.onHover(null, null, null)
  }

  /** pans a box into the part of the drawing a phone's open sheet leaves uncovered, if it is out of it */
  keepInView(id: string) {
    const q = this.model?.geometry().nodes.find((g) => g.n.id === id)
    if (!q) return
    const R = this.room(), H = Math.max(80, R.height - this.inset), k = this.k
    const x = this.tx + q.x * k, y = this.ty + q.y * k, hw = (q.w * k) / 2, hh = (q.h * k) / 2
    if (x - hw >= 0 && x + hw <= R.width && y - hh >= 0 && y + hh <= H) return
    this.tx = R.width / 2 - q.x * k
    this.ty = H / 2 - q.y * k
    this.clamp()
    this.setView()
  }

  focusBox(id: string) {
    const g = this.elementFor(id)
    if (!g) return
    this.setRoving(id)
    g.focus({ preventScroll: true })
  }

  private local(e: PointerEvent | WheelEvent | MouseEvent, on: Element = this.svg) {
    const R = on.getBoundingClientRect()
    return { x: e.clientX - R.left, y: e.clientY - R.top }
  }

  private idAt(target: EventTarget | null): string | null {
    const t = target as Element | null
    const g = t?.closest?.('.n, .row') as SVGGElement | null
    return g?.dataset.id ?? null
  }

  /** the next box from a box, for the arrow keys: along the flow (right, left) or across it (up, down) */
  private neighbour(id: string, key: string): string | null {
    const m = this.model!
    const start = m.byId.get(id)
    if (!start) return null
    const n = start.host ?? start
    const along = m.TB ? { fw: 'ArrowDown', bw: 'ArrowUp', a: 'ArrowLeft', b: 'ArrowRight' } : { fw: 'ArrowRight', bw: 'ArrowLeft', a: 'ArrowUp', b: 'ArrowDown' }
    if (key === along.fw || key === along.bw) {
      const fw = key === along.fw
      const cand = m.E.filter((e) => !e.rev && (fw ? e.S === n : e.T === n)).map((e) => (fw ? e.T : e.S))
      if (!cand.length) return null
      cand.sort((x, y) => Math.abs(x.v - n.v) - Math.abs(y.v - n.v))
      return cand[0].id
    }
    if (key === along.a || key === along.b) {
      const layer = m.layers[n.rank].filter((v): v is LNode => !v.isDummy)
      const i = layer.indexOf(n) + (key === along.a ? -1 : 1)
      return layer[i]?.id ?? null
    }
    return null
  }

  private bind() {
    const svg = this.svg
    svg.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'mouse' && (!this.gest || this.gest.type === 'none')) this.hover(this.idAt(e.target), 'pointer')
    })
    svg.addEventListener('pointerleave', () => this.hover(null, 'pointer'))
    svg.addEventListener('focusin', (e) => {
      const id = this.idAt(e.target)
      if (!id) return
      this.setRoving(id)
      // a tap or click focuses the box too; only keyboard focus shows the note (a tap would cover the drawing)
      if ((e.target as Element).matches(':focus-visible')) this.hover(id, 'keyboard')
    })
    svg.addEventListener('focusout', () => this.hover(null, 'keyboard'))
    svg.addEventListener('keydown', (e) => {
      const id = this.idAt(e.target)
      if (!id) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (!this.live) this.cb.onSelect(id, 'keyboard')
        else if (!e.repeat && this.live.canHold(id)) this.live.onToggle(id)
        return
      }
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const next = this.neighbour(id, e.key)
        if (!next) return
        this.focusBox(next)
        // keep the focused box on screen
        const r = this.rectOf(next), R = this.room()
        if (r && (r.x < 8 || r.y < 8 || r.x + r.w > R.width - 8 || r.y + r.h > R.height - 8)) {
          this.tx += R.width / 2 - (r.x + r.w / 2)
          this.ty += R.height / 2 - (r.y + r.h / 2)
          this.clamp()
          this.autoView = false
          this.setView()
        }
      }
    })
    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      if (e.pointerType !== 'touch') this.engage()
      // a treatment held down: the finger stays on it, and neither moves the drawing nor chooses
      const row = this.live ? this.idAt(e.target) : null
      if (row && this.live?.canHold(row)) {
        svg.setPointerCapture(e.pointerId)
        this.live.onPress(row, e.pointerId)
        return
      }
      const p = this.local(e)
      this.ptrs.set(e.pointerId, p)
      if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()]
        this.gest = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), p0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
        return
      }
      // in an embed, one finger scrolls the page, so the drawing waits for a second finger (or a tap)
      const touchScroll = e.pointerType === 'touch' && this.inPage
      this.gest = { type: touchScroll ? 'tap' : 'pan', p0: p, tx: this.tx, ty: this.ty, id: this.idAt(e.target), moved: false }
      if (!touchScroll) svg.setPointerCapture(e.pointerId)
    })
    svg.addEventListener('pointermove', (e) => {
      const g = this.gest
      if (!this.ptrs.has(e.pointerId) || !g) return
      const p = this.local(e)
      this.ptrs.set(e.pointerId, p)
      if (g.type === 'pinch' && this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
        this.tx += mx - g.p0!.x
        this.ty += my - g.p0!.y
        g.p0 = { x: mx, y: my }
        this.zoomAt(d / g.d!, mx, my)
        g.d = d
        return
      }
      if (!g.moved && g.p0 && Math.hypot(p.x - g.p0.x, p.y - g.p0.y) > 5) {
        g.moved = true
        if (g.type === 'pan') {
          svg.classList.add('panning')
          this.hover(null, 'pointer')
        }
      }
      if (g.moved && g.type === 'pan') {
        this.tx = g.tx! + p.x - g.p0!.x
        this.ty = g.ty! + p.y - g.p0!.y
        this.clamp()
        this.autoView = false
        this.setView()
      }
    })
    const end = (e: PointerEvent) => {
      this.live?.onPress(null, e.pointerId)
      if (!this.ptrs.has(e.pointerId)) return
      const g = this.gest
      this.ptrs.delete(e.pointerId)
      svg.classList.remove('panning')
      if (!g) return
      if (e.type === 'pointercancel') {
        if (g.type === 'tap' && !this.ptrs.size) this.cb.onHint(this.touchHint)
      } else if ((g.type === 'pan' || g.type === 'tap') && !g.moved && !this.live) this.cb.onSelect(g.id ?? null, 'pointer')
      this.gest = this.ptrs.size ? { type: 'none' } : null
    }
    svg.addEventListener('pointerup', end)
    svg.addEventListener('pointercancel', end)
    // scrolling zooms toward the pointer, like a map (wheel.ts); on a page that holds the drawing, only after a click
    svg.addEventListener('wheel', (e) => {
      if (wheelAction(e, this.inPage, this.engaged) === 'page') {
        if (!this.hinted) this.cb.onHint('Click the drawing, then scroll to zoom')
        this.hinted = true
        return
      }
      e.preventDefault()
      const p = this.local(e)
      this.zoomAt(wheelFactor(e), p.x, p.y)
    }, { passive: false })
    // the pointer left the explorer (the iframe, or the window): scrolling goes back to the page. Browsers don't always
    // tell a frame, so the page around it also says so (disengage, from the App)
    const leave = (e: Event) => {
      if (e instanceof MouseEvent && e.relatedTarget) return
      this.disengage()
    }
    document.addEventListener('mouseout', leave)
    window.addEventListener('blur', leave)
    this.offDoc = () => {
      document.removeEventListener('mouseout', leave)
      window.removeEventListener('blur', leave)
    }
    // the overview map: press or drag to move the view there
    const miniMove = (e: PointerEvent) => {
      const R = this.mini.getBoundingClientRect(), vb = this.mini.viewBox.baseVal
      const s = Math.min(R.width / vb.width, R.height / vb.height)
      const ox = (R.width - vb.width * s) / 2, oy = (R.height - vb.height * s) / 2
      const wx = vb.x + (e.clientX - R.left - ox) / s, wy = vb.y + (e.clientY - R.top - oy) / s
      const V = this.room()
      this.tx = V.width / 2 - wx * this.k
      this.ty = V.height / 2 - wy * this.k
      this.clamp()
      this.autoView = false
      this.setView()
    }
    this.mini.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') this.engage()
      this.mini.setPointerCapture(e.pointerId)
      this.gest = { type: 'mini' }
      miniMove(e)
    })
    this.mini.addEventListener('pointermove', (e) => { if (this.gest?.type === 'mini') miniMove(e) })
    const miniEnd = () => { if (this.gest?.type === 'mini') this.gest = null }
    this.mini.addEventListener('pointerup', miniEnd)
    this.mini.addEventListener('pointercancel', miniEnd)
  }

  /** sizes the drawing to its own bounds for printing; returns a function that puts the screen view back */
  preparePrint(): () => void {
    // landscape paper: a downward flow is laid out to the right for printing, and put back after
    const flowBack = this.dir === 'TB' ? this.dirMode : null
    // the reader's own zoom and pan come back after, even though the drawing is laid out twice meanwhile
    const view = { k: this.k, tx: this.tx, ty: this.ty, auto: this.autoView }
    if (flowBack) {
      this.dirMode = 'LR'
      this.build()
    }
    const b = this.bounds, pad = 10
    const prev = this.world.getAttribute('transform') ?? ''
    this.world.setAttribute('transform', '')
    this.svg.setAttribute('viewBox', `${(b.x - pad).toFixed(1)} ${(b.y - pad).toFixed(1)} ${(b.w + 2 * pad).toFixed(1)} ${(b.h + 2 * pad).toFixed(1)}`)
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    this.svg.style.setProperty('--halo', '4px')
    this.svg.style.setProperty('--k', '1')
    return () => {
      this.svg.removeAttribute('viewBox')
      this.svg.removeAttribute('preserveAspectRatio')
      this.world.setAttribute('transform', prev)
      if (flowBack) {
        this.dirMode = flowBack
        this.build()
        this.k = view.k
        this.tx = view.tx
        this.ty = view.ty
        this.autoView = view.auto
      }
      this.setView()
    }
  }
}
