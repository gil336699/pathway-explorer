// Which chains of a PDB entry are the box's protein: the polymer entities whose reference sequence (UniProt) is
// the one named in the content, read from the entry's own mmCIF, so no second request is needed.

import { readCif } from '../../vendor/molecule-studio/src/molecule/mmcif'

/** a CIF category as rows of name to value (readCif makes single-row categories into one-row loops) */
function table(cif: ReturnType<typeof readCif>, cat: string): Record<string, string>[] {
  const loop = cif.loops.get(cat)
  return loop ? loop.rows.map((r) => Object.fromEntries(loop.fields.map((f, i) => [f, r[i]]))) : []
}

/** an accession without its isoform suffix: an entry may cite P00519-2, the content the protein, P00519 */
const base = (acc: string) => acc.trim().toUpperCase().replace(/-\d+$/, '')

/**
 * each polymer chain's reference accessions (isoform suffix dropped), UniProt first, read from the entry's own
 * mmCIF. An entity can have several rows: 6BCX gives mTOR a "PDB 6BCX" row before its UniProt one, and a chimera has
 * one row per part, so every row counts.
 */
export function accessionsOf(text: string): Record<string, string[]> {
  const cif = readCif(text)
  const ofEntity = new Map<string, string[]>()
  for (const r of table(cif, '_struct_ref')) {
    const acc = base(r.pdbx_db_accession ?? '')
    if (!acc || acc === '?') continue
    const list = ofEntity.get(r.entity_id) ?? []
    if (list.includes(acc)) continue
    if ((r.db_name ?? '').toUpperCase() === 'UNP') list.unshift(acc)
    else list.push(acc)
    ofEntity.set(r.entity_id, list)
  }
  const out: Record<string, string[]> = {}
  for (const r of table(cif, '_entity_poly')) {
    const acc = ofEntity.get(r.entity_id)
    if (!acc) continue
    for (const c of (r.pdbx_strand_id ?? '').split(',')) if (c.trim()) out[c.trim()] = acc
  }
  return out
}

/** the author chain ids that carry one of these UniProt accessions (one, or several joined by commas for a complex) */
export function chainsFor(acc: Record<string, string[]>, uniprot: string): string[] {
  const want = new Set(uniprot.split(',').map(base).filter(Boolean))
  return Object.keys(acc).filter((c) => acc[c].some((a) => want.has(a)))
}

/** the author chain ids of the polymer entities whose reference sequence is one of these UniProt accessions */
export function chainsOf(text: string, uniprot: string): string[] {
  return chainsFor(accessionsOf(text), uniprot)
}
