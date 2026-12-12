import { describe, expect, it } from 'vitest'
import { isStateHash, readHash, writeHash } from './state'

describe('the address holds the view', () => {
  it('round-trips a box, flow, theme and print', () => {
    const s = { sel: 'α-Syn~p', flow: 'TB' as const, theme: 'blueprint' as const, print: true }
    expect(readHash(writeHash(s))).toEqual(s)
  })
  it('leaves defaults out of the address', () => {
    expect(writeHash({ sel: null, flow: 'auto', theme: null, print: false })).toBe('')
    expect(readHash('')).toEqual({ sel: null, flow: 'auto', theme: null, print: false })
  })
  it('drops values it does not know', () => {
    expect(readHash('#sel=Nope&flow=sideways&theme=pink&print=yes', (id) => id === 'MIF')).toEqual({ sel: null, flow: 'auto', theme: null, print: false })
    expect(readHash('#sel=MIF', (id) => id === 'MIF').sel).toBe('MIF')
  })
})

describe('which addresses hold the view', () => {
  it('takes state and an empty address, not a link to a part of the page', () => {
    for (const h of ['', '#', '#sel=MIF', '#flow=TB', '#sel=MIF&theme=blueprint', '#print=1']) expect(isStateHash(h), h).toBe(true)
    for (const h of ['#sheet', '#top', '#selected']) expect(isStateHash(h), h).toBe(false)
  })
})
