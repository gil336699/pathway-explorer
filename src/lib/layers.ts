// What is open over the drawing (Explore, the phone's detail sheet, the help), as steps the browser's Back button
// closes one at a time before it goes to the box chosen before, or leaves the page. Each open layer is a history
// entry with the same address; its state lists the layers open at that point, lowest first.

export type Layer = 'full' | 'hold' | 'sheet' | 'help'

/** the layers the current history entry stands for */
export function layersOf(state: unknown): Layer[] {
  const l = (state as { layers?: unknown } | null)?.layers
  return Array.isArray(l) ? (l as Layer[]) : []
}

export interface Plan {
  /** a newly chosen box: its address goes in a new entry, or takes the place of a layer that closed with the choice */
  box: { how: 'push' | 'replace'; layers: Layer[] } | null
  /** entries to add, one a layer */
  push: Layer[][]
  /** entries to step back, for layers closed by hand */
  back: number
}

/**
 * How to bring the history in step with the screen. `cur` is what the current entry stands for, `want` what is open
 * now. A box chosen from an open sheet takes the sheet's entry, and the sheet gets a new one on top, so Back closes
 * the sheet, then goes to the box before.
 */
export function planLayers(cur: Layer[], want: Layer[], newBox: boolean): Plan {
  let base = cur
  let box: Plan['box'] = null
  if (newBox) {
    base = cur.filter((l) => l !== 'sheet' && want.includes(l))
    box = { how: base.length < cur.length ? 'replace' : 'push', layers: base }
  }
  let same = 0
  while (same < base.length && same < want.length && base[same] === want[same]) same++
  const back = base.length - same
  // steps back land later (popstate): what is still missing is added then
  const push: Layer[][] = []
  if (!back) for (let i = same; i < want.length; i++) push.push(want.slice(0, i + 1))
  return { box, push, back }
}
