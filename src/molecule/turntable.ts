// A protein turning slowly, drawn live by Molecule Studio's engine (vendor/molecule-studio, a git submodule, so
// improvements there reach here), in its Molecule of the Month style: Illustrate's graded black outlines, flat
// Goodsell colours and soft crevice shadows. Drawn as atoms (spacefill) or as a smooth surface.

import { buildDrawList, type DrawList } from '../../vendor/molecule-studio/src/molecule/appearance'
import { principalAxes, viewRotation } from '../../vendor/molecule-studio/src/molecule/axes'
import type { RepGeometry } from '../../vendor/molecule-studio/src/molecule/representation'
import { cloneRecipe, PRESETS } from '../../vendor/molecule-studio/src/illustrate/recipe'
import { MoleculeRenderer } from '../../vendor/molecule-studio/src/render/renderer'
import { mulQ, turn } from '../../vendor/molecule-studio/src/lib/turn'
import { buildInWorker, stopRepresentation } from '../../vendor/molecule-studio/src/worker/repClient'
import { legendFor, type LegendRow } from './legend'
import { appearanceFor, type Loaded } from './load'

export { CALLED_OFF, fetchCif, isParsed, load, loadEntry, type Loaded } from './load'

type Q = [number, number, number, number]

/** atoms: every atom as a sphere (spacefill); surface: Molecule Studio's smooth (Gaussian) surface */
export type Look = 'atoms' | 'surface'

/**
 * surfaces kept for the boxes seen last, so going back to one shows it at once: up to 4, and no more than this many
 * bytes in all, since one surface of a large assembly is big (the inflammasome disc's is about 87 MB). The one shown
 * is always kept.
 */
const KEEP = 4
const KEEP_BYTES = 96e6

/** the bytes a surface holds: the typed arrays in it, one level down (its mesh's buffers, its spheres' lists) */
export function bytesOf(g: object): number {
  let n = 0
  for (const v of Object.values(g)) {
    if (ArrayBuffer.isView(v)) n += v.byteLength
    else if (v && typeof v === 'object') for (const w of Object.values(v)) if (ArrayBuffer.isView(w)) n += w.byteLength
  }
  return n
}

/**
 * Draws one molecule on a canvas, turning about the vertical. `start` and `stop` turn it; `drag` turns it by hand.
 * Throws from the constructor when the browser lacks WebGL 2 with float targets.
 */
export class Turntable {
  private r: MoleculeRenderer
  private list: DrawList | null = null
  private key = ''
  /** the worker keeps the last structure sent; a new number sends the next one */
  private serial = 0
  private surfaces = new Map<string, RepGeometry>()
  private base: Q = [0, 0, 0, 1]
  private angle = 0.35
  private tilt: Q = [0, 0, 0, 1]
  private raf = 0
  private last = 0
  private scale = 10
  private size = { w: 1, h: 1, dpr: 1 }
  private loaded: Loaded | null = null
  /** radians per second */
  speed = 0.35
  running = false
  /** the look asked for; the drawing shows atoms until a surface is built */
  look: Look = 'atoms'
  /** the colour key for the molecule shown; empty when it is drawn in one colour */
  legend: LegendRow[] = []
  /** called after each drawn frame, for tests and the print still */
  onFrame?: () => void

  constructor(readonly canvas: HTMLCanvasElement) {
    this.r = new MoleculeRenderer(canvas)
    this.r.setRecipe(cloneRecipe(PRESETS.motm.recipe))
  }

  /** `key` names the molecule (entry and protein), for the surfaces kept */
  setMolecule(l: Loaded, key: string) {
    stopRepresentation()
    const list = buildDrawList(l.s, appearanceFor(l), l.only)
    this.list = list
    this.loaded = l
    this.key = key
    this.serial++
    this.legend = legendFor(l, list.colours)
    const surface = this.look === 'surface' ? this.surfaces.get(key) : undefined
    this.r.setDrawList(surface ? { ...list, rep: surface } : list)
    this.base = viewRotation(principalAxes(list.position, list.count), 'front')
    this.fit()
    this.draw('final')
  }

  /** whether the surface for the molecule shown is built already */
  hasSurface(): boolean {
    return this.surfaces.has(this.key)
  }

  /**
   * Draws the molecule as atoms or as a smooth surface. A surface is built off the page's thread the first time;
   * the atoms stay on screen meanwhile. Resolves once the drawing shows the look (or a newer choice replaced it);
   * rejects if the surface can't be built.
   */
  async setLook(look: Look): Promise<void> {
    this.look = look
    const { list, loaded: l, key } = this
    if (!list || !l) return
    if (look === 'atoms') {
      stopRepresentation()
      this.r.setDrawList(list)
      this.redraw()
      return
    }
    let g = this.surfaces.get(key)
    if (!g) {
      g = await buildInWorker(this.serial, l.s, list, 'gaussian', { surfaceColor: 'residue' })
      this.surfaces.set(key, g)
      // keep the last few, oldest out first, within the byte budget
      let bytes = 0
      for (const s of this.surfaces.values()) bytes += bytesOf(s)
      for (const [k, s] of this.surfaces) {
        if (this.surfaces.size <= KEEP && bytes <= KEEP_BYTES) break
        if (k === key) continue
        bytes -= bytesOf(s)
        this.surfaces.delete(k)
      }
    }
    // still this molecule and still asked for
    if (this.key !== key || this.look !== 'surface') return
    this.r.setDrawList({ ...list, rep: g })
    this.redraw()
  }

  resize(w: number, h: number, dpr: number) {
    this.size = { w: Math.max(1, w), h: Math.max(1, h), dpr }
    this.r.resize(this.size.w, this.size.h, dpr)
    this.fit()
    if (!this.running) this.draw('final')
  }

  private fit() {
    if (!this.list) return
    this.scale = (Math.min(this.size.w, this.size.h) * 0.9) / (2 * Math.max(1, this.list.extent))
  }

  private rotation(): Q {
    const half = this.angle / 2
    const spin: Q = [0, Math.sin(half), 0, Math.cos(half)]
    return mulQ(this.tilt, mulQ(spin, this.base))
  }

  /** a still drawing is drawn again at full quality; a turning one picks up the change on its next frame */
  private redraw() {
    if (!this.running) this.draw('final')
  }

  draw(q: 'draft' | 'final' = 'draft') {
    if (!this.list) return
    this.r.setView({ rotation: this.rotation(), pan: [0, 0], scale: this.scale })
    this.r.render(q)
    this.onFrame?.()
  }

  start() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    const tick = (t: number) => {
      if (!this.running) return
      const dt = Math.min(0.1, (t - this.last) / 1000)
      this.last = t
      this.angle += dt * this.speed
      this.draw('draft')
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.draw('final')
  }

  /** a drag across turns about the vertical, up and down tips it */
  drag(dx: number, dy: number) {
    this.angle += dx * 0.01
    this.tilt = turn(this.tilt, 0, dy * 0.01)
    this.draw('draft')
  }

  dispose() {
    this.stop()
    stopRepresentation()
    this.r.dispose()
  }
}
