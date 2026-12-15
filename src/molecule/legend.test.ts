import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { partColor } from '../../vendor/molecule-studio/src/app/model'
import { buildDrawList } from '../../vendor/molecule-studio/src/molecule/appearance'
import { legendFor } from './legend'
import { appearanceFor, keyNames, load, loadEntry, type Loaded } from './load'

// real entries from Molecule Studio's test files
const fixture = (f: string) => {
  const b = readFileSync(new URL(`../../vendor/molecule-studio/test-fixtures/${f}`, import.meta.url))
  return f.endsWith('.gz') ? gunzipSync(b).toString('utf8') : b.toString('utf8')
}

function drawn(file: string, id: string, uniprot: string) {
  const l = load(fixture(file), id, uniprot)
  const list = buildDrawList(l.s, appearanceFor(l), l.only)
  return { l, list, rows: legendFor(l, list.colours) }
}

describe('legendFor', () => {
  // haemoglobin: alpha (P69905) on chains A and C, beta (P68871) on B and D, plus haem, phosphate and water
  it('keys only the chains drawn, a swatch per chain in the colour it is drawn in', () => {
    const { l, list, rows } = drawn('4HHB.cif.gz', '4HHB', 'P69905')
    expect(rows.map((r) => r.name)).toEqual(['Hemoglobin subunit alpha, chains A, C'])
    const idx = (id: string) => l.s.chains.findIndex((c) => c.id === id)
    expect(rows[0].colors).toEqual([partColor(list.colours, idx('A')), partColor(list.colours, idx('C'))])
  })

  it('names every protein when the entry has no UniProt match, and no haem, ions or water', () => {
    const { rows } = drawn('4HHB.cif.gz', '4HHB', '')
    expect(rows.map((r) => r.name)).toEqual(['Hemoglobin subunit alpha, chains A, C', 'Hemoglobin subunit beta, chains B, D'])
    expect(rows.flatMap((r) => r.colors)).toHaveLength(4)
  })

  it('leaves out chains the biological assembly leaves out', () => {
    // as in 5C1Z: two copies of the protein in the entry, one in its assembly
    const l = load(fixture('4HHB.cif.gz'), '4HHB', 'P69905')
    const one: Loaded = { ...l, s: { ...l.s, assemblies: [{ id: 'one', groups: [{ chains: ['A', 'B'], operators: [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]] }] }] }, assembly: 'one' }
    const list = buildDrawList(one.s, appearanceFor(one), one.only)
    // chain C carries the accession but isn't drawn: one chain, one colour, no key
    expect(legendFor(one, list.colours)).toEqual([])
  })

  it('gives a protein the file splits into molecules of one name a single row', () => {
    // as in 4DQY (three PARP-1 fragments) and 2HBQ (caspase-1 p20 and p10): both haemoglobin molecules renamed alike
    const l = load(fixture('4HHB.cif.gz'), '4HHB', '')
    const same: Loaded = { ...l, s: { ...l.s, entities: l.s.entities.map((e) => (e.kind === 'polymer' ? { ...e, name: 'Hemoglobin' } : e)) } }
    const list = buildDrawList(same.s, appearanceFor(same), same.only)
    const rows = legendFor(same, list.colours)
    expect(rows.map((r) => r.name)).toEqual(['Hemoglobin, chains A–D'])
    expect(rows[0].colors).toHaveLength(4)
  })

  it('has no key for a picture in one colour', () => {
    // crambin: one chain
    expect(drawn('1CRN.cif', '1CRN', 'P01542').rows).toEqual([])
  })
  // an assembly of two proteins (8EJ4: ten NLRP3 and ten NEK7) reads best as two colours, not twenty
  it('colours by protein when the structure asks, and by chain otherwise', () => {
    const text = fixture('4HHB.cif.gz')
    const swatches = (l: Loaded) => legendFor(l, buildDrawList(l.s, appearanceFor(l), l.only).colours).map((r) => new Set(r.colors).size)
    expect(swatches(loadEntry(text, '4HHB', 'P69905,P68871', 'molecule'))).toEqual([1, 1])
    expect(swatches(loadEntry(text, '4HHB', 'P69905,P68871'))).toEqual([2, 2])
  })

  it('names each protein as the caption does when a box names several', () => {
    const l = load(fixture('4HHB.cif.gz'), '4HHB', 'P69905,P68871')
    const named: Loaded = { ...l, colorBy: 'molecule', names: keyNames(l.acc, 'P69905,P68871', 'HBA1,HBB') }
    const list = buildDrawList(named.s, appearanceFor(named), named.only)
    expect(legendFor(named, list.colours).map((r) => r.name)).toEqual(['HBA1', 'HBB'])
    // one protein: the entry's own name stays
    expect(keyNames(l.acc, 'P69905', 'HBA1')).toBeUndefined()
  })
})
