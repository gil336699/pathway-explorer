// A protein turning slowly, drawn live by Molecule Studio's engine (vendor/molecule-studio, a git submodule, so
// improvements there reach here). Only the box's own protein is drawn: its chains from the entry's first
// biological assembly, with ligands, ions, water and partner proteins taken away.

import { buildDrawList, DEFAULT_APPEARANCE, type Appearance, type DrawList } from '../../vendor/molecule-studio/src/molecule/appearance'
import { principalAxes, viewRotation } from '../../vendor/molecule-studio/src/molecule/axes'
import { parseStructure } from '../../vendor/molecule-studio/src/molecule/mmcif'
import { chainsOf } from './chains'
import { KIND, type Structure } from '../../vendor/molecule-studio/src/molecule/structure'
import { cloneRecipe, PRESETS } from '../../vendor/molecule-studio/src/illustrate/recipe'
import { MoleculeRenderer } from '../../vendor/molecule-studio/src/render/renderer'
import { mulQ, turn } from '../../vendor/molecule-studio/src/lib/turn'

type Q = [number, number, number, number]

export interface Loaded {
  s: Structure
  /** 1 for the atoms drawn: protein atoms in the chains that carry the UniProt accession */
  only: Uint8Array
  chains: string[]
  assembly: string
}

const cache = new Map<string, Promise<string>>()

/** the entry's mmCIF text, fetched once per page */
export function fetchCif(id: string): Promise<string> {
  const key = id.toUpperCase()
  let p = cache.get(key)
  if (!p) {
    p = fetch(`https://files.rcsb.org/download/${key}.cif`).then((r) => {
      if (!r.ok) throw new Error(`The RCSB PDB answered ${r.status} for ${key}.`)
      return r.text()
    })
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

export function load(text: string, id: string, uniprot: string): Loaded {
  const s = parseStructure(text, `${id}.cif`)
  let chains = uniprot ? chainsOf(text, uniprot) : []
  const chainIdx = new Set<number>()
  s.chains.forEach((c, i) => {
    if (chains.includes(c.id)) chainIdx.add(i)
  })
  // no match (an entry without a UniProt reference): draw all the protein
  if (!chainIdx.size) {
    s.chains.forEach((_, i) => chainIdx.add(i))
    chains = s.chains.map((c) => c.id)
  }
  const only = new Uint8Array(s.atomCount)
  for (let i = 0; i < s.atomCount; i++) only[i] = s.kind[i] === KIND.protein && chainIdx.has(s.chain[i]) ? 1 : 0
  // the first biological assembly that holds one of the chains
  const asm = s.assemblies.find((a) => a.groups.some((g) => g.chains.some((c) => chains.includes(c))))
  return { s, only, chains, assembly: asm?.id ?? '' }
}

export function appearanceFor(l: Loaded): Appearance {
  return {
    ...DEFAULT_APPEARANCE,
    colorBy: 'chain',
    showLigands: false,
    showIons: false,
    showWater: false,
    showLipids: false,
    showHydrogen: false,
    assembly: l.assembly,
  }
}

/**
 * Draws one molecule on a canvas, turning about the vertical. `start` and `stop` turn it; `drag` turns it by hand.
 * Throws from the constructor when the browser lacks WebGL 2 with float targets.
 */
export class Turntable {
  private r: MoleculeRenderer
  private list: DrawList | null = null
  private base: Q = [0, 0, 0, 1]
  private angle = 0.35
  private tilt: Q = [0, 0, 0, 1]
  private raf = 0
  private last = 0
  private scale = 10
  private size = { w: 1, h: 1, dpr: 1 }
  /** radians per second */
  speed = 0.35
  running = false
  /** called after each drawn frame, for tests and the print still */
  onFrame?: () => void

  constructor(readonly canvas: HTMLCanvasElement) {
    this.r = new MoleculeRenderer(canvas)
    const recipe = cloneRecipe(PRESETS.drawing.recipe)
    recipe.drawing.detail = 'chains'
    this.r.setRecipe(recipe)
  }

  setMolecule(l: Loaded) {
    const list = buildDrawList(l.s, appearanceFor(l), l.only)
    this.list = list
    this.r.setDrawList(list)
    this.base = viewRotation(principalAxes(list.position, list.count), 'front')
    this.fit()
    this.draw('final')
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
    this.r.dispose()
  }
}
