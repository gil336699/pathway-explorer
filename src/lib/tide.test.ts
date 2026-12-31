import { describe, expect, it } from 'vitest'
import { M124 } from '../data/m124'
import { parse } from '../graph/parse'
import { END, SOURCE, Tide } from './tide'

const g = parse(M124)
const settle = (t: Tide) => {
  let n = 0
  while (t.step()) if (++n > 60) throw new Error('never settles')
  return t.ends().open
}
const open = (...names: string[]) => {
  const t = new Tide(g)
  settle(t)
  t.hold(names)
  return settle(t)
}

describe('hold it back', () => {
  it('starts at aggregation and reaches Cell death by seven arrows', () => {
    const t = new Tide(g)
    expect([...t.on]).toEqual([SOURCE])
    expect(t.ends().open).toBe(0)
    expect(settle(t)).toBe(7)
    expect(t.on.has(END)).toBe(true)
  })
  it('leaves out what acts before or on aggregation, and counts NLRP3 inhibitors once', () => {
    const names = new Tide(g).treatments.map((t) => t.name)
    expect(names).toHaveLength(15)
    for (const n of ['α-Syn aggregation inhibitors', 'α-Syn reduction', 'GBA modulators']) expect(names).not.toContain(n)
    expect(new Tide(g).treatments.find((t) => t.name === 'NLRP3 inhibitors')?.steps).toEqual(['NLRP3~g', 'NLRP3~n'])
  })
  it('closes only what the drawing says', () => {
    expect(open('PARP inhibitors')).toBe(6)
    expect(open('Lag3 inhibitors')).toBe(7)
    expect(open('mTORC1 inhibitors')).toBe(5)
    // the arrow from mitochondrial dysfunction closes too: it is the NLRP3 inflammasome
    expect(open('NLRP3 inhibitors')).toBe(5)
  })
  it('takes five at once to close all seven, never four', () => {
    const names = new Tide(g).treatments.map((t) => t.name)
    expect(open('Asic1 inhibitor', 'cGAS inhibitors', 'NLRP3 inhibitors', 'mTORC1 inhibitors', 'MIF nuclease inhibitors')).toBe(0)
    const t = new Tide(g)
    let least = 7
    const walk = (i: number, c: string[]) => {
      if (c.length === 4) {
        t.hold(c)
        least = Math.min(least, settle(t))
        return
      }
      for (let j = i; j < names.length; j++) walk(j + 1, [...c, names[j]])
    }
    walk(0, [])
    expect(least).toBeGreaterThan(0)
  })
  it('comes back when let go, the same as before', () => {
    const t = new Tide(g)
    settle(t)
    const full = [...t.on].sort()
    t.hold(t.treatments.map((x) => x.name))
    expect(settle(t)).toBe(0)
    expect(t.on.has(END)).toBe(false)
    t.hold([])
    expect(settle(t)).toBe(7)
    expect([...t.on].sort()).toEqual(full)
  })
})
