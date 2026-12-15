import { describe, expect, it } from 'vitest'
import { isStateHash, readHash, resolveBox, writeHash } from './state'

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
    const only = (id: string) => (id === 'MIF' ? id : null)
    expect(readHash('#sel=Nope&flow=sideways&theme=pink&print=yes', only)).toEqual({ sel: null, flow: 'auto', theme: null, print: false })
    expect(readHash('#sel=MIF', only).sel).toBe('MIF')
    expect(readHash('#sel=%E0%A4%A', only).sel).toBe(null)
  })
  it('reads a box written by hand: any case, or a name drawn more than once', () => {
    const nodes = [
      { id: 'MIF', label: 'MIF' },
      { id: 'NLRP3~g', label: 'NLRP3' },
      { id: 'NLRP3~n', label: 'NLRP3' },
    ]
    expect(resolveBox(nodes, 'MIF')).toBe('MIF')
    expect(resolveBox(nodes, 'mif')).toBe('MIF')
    expect(resolveBox(nodes, 'NLRP3')).toBe('NLRP3~g')
    expect(resolveBox(nodes, 'nlrp3~N')).toBe('NLRP3~n')
    expect(resolveBox(nodes, 'Nope')).toBe(null)
    expect(resolveBox(nodes, ' ')).toBe(null)
  })
})

describe('which addresses hold the view', () => {
  it('takes state and an empty address, not a link to a part of the page', () => {
    for (const h of ['', '#', '#sel=MIF', '#flow=TB', '#sel=MIF&theme=blueprint', '#print=1']) expect(isStateHash(h), h).toBe(true)
    for (const h of ['#sheet', '#top', '#selected']) expect(isStateHash(h), h).toBe(false)
  })
})
