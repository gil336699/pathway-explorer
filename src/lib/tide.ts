// "Hold it back": the drawing's arrows, running. It starts once α-synuclein has aggregated; every step passes it on to
// the next, and a step whose treatment is held passes nothing on. It follows the arrows of this one drawing and
// nothing else: it is not a model of the disease.

import type { Graph } from '../graph/parse'

export const SOURCE = 'α-Syn aggregation'
export const END = 'Cell death'

export interface Arrow { s: string; t: string; loop: boolean }

export interface Treatment {
  /** its name; NLRP3 inhibitors, drawn in glia and in neurons, are one treatment that acts on both */
  name: string
  /** its rows in the drawing */
  rows: string[]
  /** the steps it acts on */
  steps: string[]
}

/**
 * Arrows a held step closes besides its own: mitochondrial oxidants switch on the NLRP3 inflammasome (Panicker 2022,
 * PMID 35654037), so a held NLRP3 closes Inflammasome activation whichever arrow leads there.
 */
const NEEDS: Record<string, string> = {
  'Inflammasome activation~g': 'NLRP3~g',
  'Inflammasome activation~n': 'NLRP3~n',
}

export class Tide {
  /** the arrows after aggregation, those that loop back to before it left out */
  readonly arrows: Arrow[]
  readonly treatments: Treatment[]
  readonly steps: Set<string>
  /** the steps reached so far */
  on = new Set<string>([SOURCE])
  held = new Set<string>()

  constructor(g: Graph) {
    const act = g.edges.filter((e) => e.type === 'act').map((e) => ({ s: e.s, t: e.t, loop: e.loop }))
    this.steps = new Set([SOURCE])
    for (const s of this.steps) for (const e of act) if (!e.loop && e.s === s) this.steps.add(e.t)
    this.arrows = act.filter((e) => this.steps.has(e.s) && this.steps.has(e.t) && e.t !== SOURCE)
    const by = new Map<string, Treatment>()
    for (const e of g.edges) {
      if (e.type !== 'inh' || !this.steps.has(e.t) || e.t === SOURCE) continue
      const name = e.s.split('~')[0]
      const t = by.get(name) ?? { name, rows: [], steps: [] }
      t.rows.push(e.s)
      t.steps.push(e.t)
      by.set(name, t)
    }
    this.treatments = [...by.values()]
  }

  /** the treatments held, by name */
  hold(names: Iterable<string>) {
    const n = new Set(names)
    this.held = new Set(this.treatments.filter((t) => n.has(t.name)).flatMap((t) => t.steps))
  }

  /** closed by a held treatment, whether or not anything has reached it */
  shut(e: Arrow): boolean {
    return this.held.has(e.s) || this.held.has(NEEDS[e.t] ?? '')
  }

  /** something runs along it now */
  runs(e: Arrow): boolean {
    return this.on.has(e.s) && !this.shut(e)
  }

  /** the arrows into Cell death, and how many run */
  ends(): { arrows: Arrow[]; open: number } {
    const arrows = this.arrows.filter((e) => e.t === END)
    return { arrows, open: arrows.filter((e) => this.runs(e)).length }
  }

  /** where it will settle with what is held now */
  private reach(): Set<string> {
    const r = new Set([SOURCE])
    for (const s of r) for (const e of this.arrows) if (e.s === s && !this.shut(e)) r.add(e.t)
    return r
  }

  /** one arrow further everywhere: steps fed now are reached, steps no longer fed fade. True if anything changed */
  step(): boolean {
    const goal = this.reach(), next = new Set(this.on)
    for (const e of this.arrows) if (this.runs(e) && goal.has(e.t)) next.add(e.t)
    // loops don't keep a step going once its own feed is closed, so a fade always ends
    for (const s of this.on) if (!goal.has(s) && !this.arrows.some((e) => e.t === s && !e.loop && this.runs(e))) next.delete(s)
    const changed = next.size !== this.on.size || [...next].some((s) => !this.on.has(s))
    this.on = next
    return changed
  }
}
