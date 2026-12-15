import { describe, expect, it } from 'vitest'
import { accessionsOf, chainsOf } from './chains'

// two entities: MIF (P14174) on chains A, B, C and a partner on chain D
const LOOPED = `data_TEST
loop_
_struct_ref.id
_struct_ref.db_name
_struct_ref.entity_id
_struct_ref.pdbx_db_accession
1 UNP 1 P14174
2 UNP 2 Q99999
loop_
_entity_poly.entity_id
_entity_poly.type
_entity_poly.pdbx_strand_id
1 'polypeptide(L)' A,B,C
2 'polypeptide(L)' D
`
// one entity, written as single items rather than loops
const SINGLE = `data_ONE
_struct_ref.id 1
_struct_ref.db_name UNP
_struct_ref.entity_id 1
_struct_ref.pdbx_db_accession P37840
_entity_poly.entity_id 1
_entity_poly.type 'polypeptide(L)'
_entity_poly.pdbx_strand_id A
`

describe('chainsOf', () => {
  it('finds the chains that carry the accession and leaves partners out', () => {
    expect(chainsOf(LOOPED, 'P14174')).toEqual(['A', 'B', 'C'])
    expect(chainsOf(LOOPED, 'p14174')).toEqual(['A', 'B', 'C'])
  })
  it('takes several accessions for a complex', () => {
    expect(chainsOf(LOOPED, 'P14174, Q99999')).toEqual(['A', 'B', 'C', 'D'])
  })
  it('reads categories written as single items', () => {
    expect(chainsOf(SINGLE, 'P37840')).toEqual(['A'])
  })
  it('gives nothing for an accession the entry lacks', () => {
    expect(chainsOf(LOOPED, 'P00000')).toEqual([])
  })
  it('matches an isoform the entry cites to the protein (2FO0 cites P00519-2 for c-Abl)', () => {
    const iso = SINGLE.replace('P37840', 'P00519-2')
    expect(chainsOf(iso, 'P00519')).toEqual(['A'])
    expect(accessionsOf(iso)).toEqual({ A: ['P00519'] })
  })
  it('reads every reference row of an entity, not only the first (6BCX lists "PDB 6BCX" before mTOR’s UniProt row)', () => {
    const two = `data_TWO
loop_
_struct_ref.id
_struct_ref.db_name
_struct_ref.entity_id
_struct_ref.pdbx_db_accession
1 PDB 1 6BCX
2 UNP 1 P42345
3 UNP 2 Q8N122
loop_
_entity_poly.entity_id
_entity_poly.type
_entity_poly.pdbx_strand_id
1 'polypeptide(L)' A,B
2 'polypeptide(L)' W,Y
`
    expect(chainsOf(two, 'P42345,Q8N122')).toEqual(['A', 'B', 'W', 'Y'])
    expect(accessionsOf(two).A).toEqual(['P42345', '6BCX'])
  })
})
