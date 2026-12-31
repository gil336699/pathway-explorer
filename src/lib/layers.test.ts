import { describe, expect, it } from 'vitest'
import { layersOf, planLayers } from './layers'

describe('layers the Back button closes', () => {
  it('adds a step for what opens, and takes it back when it is closed by hand', () => {
    expect(planLayers([], ['help'], false)).toEqual({ box: null, push: [['help']], back: 0 })
    expect(planLayers(['help'], [], false)).toEqual({ box: null, push: [], back: 1 })
    expect(planLayers(['sheet'], ['sheet', 'help'], false).push).toEqual([['sheet', 'help']])
    expect(planLayers(['help'], ['help'], false)).toEqual({ box: null, push: [], back: 0 })
  })
  it('a box chosen on its own is a new step', () => {
    expect(planLayers([], [], true)).toEqual({ box: { how: 'push', layers: [] }, push: [], back: 0 })
    expect(planLayers(['full'], ['full'], true)).toEqual({ box: { how: 'push', layers: ['full'] }, push: [], back: 0 })
  })
  it('a box chosen from the open sheet takes the sheet\u2019s step, and the sheet gets a new one', () => {
    expect(planLayers(['sheet'], ['sheet'], true)).toEqual({ box: { how: 'replace', layers: [] }, push: [['sheet']], back: 0 })
    expect(planLayers(['full', 'sheet'], ['full', 'sheet'], true)).toEqual({ box: { how: 'replace', layers: ['full'] }, push: [['full', 'sheet']], back: 0 })
  })
  it('clearing the box closes its sheet in the same step', () => {
    expect(planLayers(['sheet'], [], true)).toEqual({ box: { how: 'replace', layers: [] }, push: [], back: 0 })
  })
  it('reads any history state', () => {
    expect(layersOf(null)).toEqual([])
    expect(layersOf({ layers: 'x' })).toEqual([])
    expect(layersOf({ layers: ['help'] })).toEqual(['help'])
  })
})
