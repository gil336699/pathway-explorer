// A box's place in the flow, in words, for the detail sheet, the title block and the screen reader.

import type { LNode, Model, Trace } from '../graph/layout'

export const regArrow = (n: { reg: string | null }) => (n.reg === 'up' ? '↑ ' : n.reg === 'down' ? '↓ ' : '')

const uniq = (a: LNode[]) => [...new Map(a.map((x) => [x.id, x])).values()]

/** a box's place in the flow, in words: the steps right before and after it (its own arrows, as drawn), how many
 * lead to it and follow along the whole path, what blocks it */
export function flowFacts(m: Model, n: LNode, tr: Trace) {
  const target = n.host ?? n
  return {
    up: [...tr.up].filter((u) => u.kind !== 'drug').length,
    down: [...tr.down].filter((d) => d.kind !== 'drug').length,
    from: uniq(m.E.filter((e) => !e.rev && e.T === target && e.S.kind !== 'drug').map((e) => e.S)),
    next: uniq(m.E.filter((e) => !e.rev && e.S === target && e.T.kind !== 'drug').map((e) => e.T)),
    blockers: target.drugs ?? [],
    // arrows that run back against the flow are left out of the path, so name where they go
    loops: uniq(m.E.filter((e) => e.rev && e.S === target).map((e) => e.T)),
    target,
  }
}
