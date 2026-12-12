import { describe, expect, it } from 'vitest'
import { M124 } from '../data/m124'
import { layout } from '../graph/layout'
import { estimateMeasure } from '../graph/measure'
import { parse } from '../graph/parse'
import { flowFacts, regArrow } from './facts'

const m = layout(parse(M124), { dir: 'LR', measure: estimateMeasure })
m.settle()
const facts = (id: string) => flowFacts(m, m.byId.get(id)!, m.trace(id)!)

describe('a box’s place in the flow', () => {
  it('names where MIF leads and what blocks it', () => {
    const f = facts('MIF')
    expect(f.ends.map((n) => n.label)).toEqual(['Cell death'])
    expect(f.blockers.map((n) => n.label)).toEqual(['MIF nuclease inhibitors'])
    expect(f.down).toBe(1)
    expect(f.up).toBeGreaterThan(8)
  })
  it('names where a loop arrow goes back to, since the path leaves it out', () => {
    expect(facts('c-Abl').loops.map((n) => n.id)).toEqual(['α-Syn~p'])
  })
  it('gives a treatment’s target', () => {
    expect(facts('PARP inhibitors').target.id).toBe('PARP-1')
  })
  it('marks raised and lowered', () => {
    expect(regArrow({ reg: 'up' })).toBe('↑ ')
    expect(regArrow({ reg: 'down' })).toBe('↓ ')
    expect(regArrow({ reg: null })).toBe('')
  })
})
