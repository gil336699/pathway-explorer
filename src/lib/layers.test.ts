import { describe, expect, it } from 'vitest'
import { entryOf, planLayers, type Entry, type Layer } from './layers'

const box = (...layers: Layer[]): Entry => ({ layers, own: false, spent: false })
const made = (...layers: Layer[]): Entry => ({ layers, own: true, spent: false })
const spent = (...layers: Layer[]): Entry => ({ layers, own: false, spent: true })
const plan = (cur: Entry, want: Layer[], newBox = false, framed = false) => planLayers(cur, want, newBox, framed)

describe('layers the Back button closes', () => {
  it('adds a step for what opens, and takes it back when it is closed by hand', () => {
    expect(plan(box(), ['help'])).toEqual([{ op: 'push', entry: made('help') }])
    expect(plan(made('help'), []).map((o) => o.op)).toEqual(['back'])
    expect(plan(made('sheet'), ['sheet', 'help'])).toEqual([{ op: 'push', entry: made('sheet', 'help') }])
    expect(plan(made('help'), ['help'])).toEqual([])
  })
  it('a box chosen on its own is a new step, also in Explore', () => {
    expect(plan(box(), [], true)).toEqual([{ op: 'push', entry: box() }])
    expect(plan(made('full'), ['full'], true)).toEqual([{ op: 'push', entry: box('full') }])
  })
  it('a box chosen from the open sheet takes the sheet’s step, and the sheet gets a new one', () => {
    expect(plan(made('sheet'), ['sheet'], true)).toEqual([{ op: 'replace', entry: box() }, { op: 'push', entry: made('sheet') }])
    expect(plan(made('full', 'sheet'), ['full', 'sheet'], true)).toEqual([{ op: 'replace', entry: box('full') }, { op: 'push', entry: made('full', 'sheet') }])
  })
  it('clearing the box closes its sheet in the same step', () => {
    expect(plan(made('sheet'), [], true)).toEqual([{ op: 'replace', entry: box() }])
  })
  it('leaving Explore after choosing boxes in it never steps back over them', () => {
    expect(plan(box('full'), [])).toEqual([{ op: 'replace', entry: box() }])
  })
  it('inside another page it never steps back, and uses a spent step again', () => {
    expect(plan(made('sheet'), [], false, true)).toEqual([{ op: 'replace', entry: spent() }])
    expect(plan(spent(), ['sheet'], false, true)).toEqual([{ op: 'replace', entry: made('sheet') }])
    expect(plan(spent(), [], true, true)).toEqual([{ op: 'replace', entry: box() }])
  })
  it('steps back over several closed layers, one entry at a time', () => {
    expect(plan(made('sheet', 'help'), []).map((o) => o.op)).toEqual(['back'])
    expect(plan(made('sheet'), []).map((o) => o.op)).toEqual(['back'])
  })
  it('reads any history state', () => {
    expect(entryOf(null)).toEqual(box())
    expect(entryOf({ layers: 'x' })).toEqual(box())
    expect(entryOf(made('help'))).toEqual(made('help'))
  })
})
