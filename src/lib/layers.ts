// What is open over the drawing (Explore, the phone's detail sheet, "Hold it back", the help), as steps the browser's
// Back button closes one at a time before it goes to the box chosen before, or leaves the page. Each open layer is a
// history entry with the same address; the entry's state lists the layers open at that point, lowest first.

export type Layer = 'full' | 'sheet' | 'hold' | 'help'

export interface Entry {
  layers: Layer[]
  /** made by opening a layer, so stepping back from it only closes that layer. False for a chosen box's entry */
  own: boolean
  /** its layer was closed by hand and the entry is still there: the next step takes its place */
  spent: boolean
}

export function entryOf(state: unknown): Entry {
  const s = state as { layers?: unknown; own?: unknown; spent?: unknown } | null
  return { layers: Array.isArray(s?.layers) ? (s.layers as Layer[]) : [], own: s?.own === true, spent: s?.spent === true }
}

export interface Op { op: 'push' | 'replace' | 'back'; entry: Entry }

/**
 * What to do to the history so it matches the screen: `cur` is the current entry, `want` what is open now. A box
 * chosen from an open sheet takes the sheet's entry, and the sheet gets a new one on top, so Back closes the sheet,
 * then goes to the box before. `framed`: inside another page the history is shared with it, so a step back could undo
 * a step of that page; the entry is marked spent instead.
 */
export function planLayers(cur: Entry, want: Layer[], newBox: boolean, framed: boolean): Op[] {
  const ops: Op[] = []
  let at = cur
  if (newBox) {
    const layers = at.layers.filter((l) => l !== 'sheet' && want.includes(l))
    const taken = at.spent || (at.own && layers.length < at.layers.length)
    at = { layers, own: false, spent: false }
    ops.push({ op: taken ? 'replace' : 'push', entry: at })
  }
  let same = 0
  while (same < at.layers.length && same < want.length && at.layers[same] === want[same]) same++
  const closed = at.layers.length - same
  if (closed) {
    const entry: Entry = { layers: want.slice(0, same), own: false, spent: at.own }
    // stepping back lands later (popstate): what is still missing is added then
    // one entry at a time: with more than one closed, the next step follows once this one has landed
    if (at.own && !framed) return [...ops, { op: 'back', entry }]
    ops.push({ op: 'replace', entry })
    at = entry
  }
  for (let i = same; i < want.length; i++) {
    const entry: Entry = { layers: want.slice(0, i + 1), own: true, spent: false }
    ops.push({ op: at.spent ? 'replace' : 'push', entry })
    at = entry
  }
  return ops
}
