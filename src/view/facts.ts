// A box's place in the flow, in words, for the detail sheet, the title block and the screen reader.

import type { LNode, Model, Trace } from '../graph/layout'

export const regArrow = (n: { reg: string | null }) => (n.reg === 'up' ? '↑ ' : n.reg === 'down' ? '↓ ' : '')

/** a box's place in the flow, in words: how many lead to it, where it leads, what blocks it */
export function flowFacts(m: Model, n: LNode, tr: Trace) {
  const target = n.host ?? n
  const ends = [...tr.down].filter((d) => !m.E.some((e) => !e.rev && e.S === d && e.T.kind !== 'drug'))
  return {
    up: [...tr.up].filter((u) => u.kind !== 'drug').length,
    down: [...tr.down].filter((d) => d.kind !== 'drug').length,
    ends: [...new Map(ends.map((e) => [e.label, e])).values()],
    blockers: target.drugs ?? [],
    // arrows that run back against the flow are left out of the path, so name where they go
    loops: [...new Map(m.E.filter((e) => e.rev && e.S === target).map((e) => [e.T.id, e.T])).values()],
    target,
  }
}
