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

/** each polymer chain's UniProt accession (isoform suffix dropped), read from the entry's own mmCIF */
export function accessionsOf(text: string): Record<string, string> {
  const cif = readCif(text)
  const ofEntity = new Map<string, string>()
  for (const r of table(cif, '_struct_ref')) {
    const acc = base(r.pdbx_db_accession ?? '')
    if (acc && acc !== '?' && !ofEntity.has(r.entity_id)) ofEntity.set(r.entity_id, acc)
  }
  const out: Record<string, string> = {}
  for (const r of table(cif, '_entity_poly')) {
    const acc = ofEntity.get(r.entity_id)
    if (!acc) continue
    for (const c of (r.pdbx_strand_id ?? '').split(',')) if (c.trim()) out[c.trim()] = acc
  }
  return out
}

/** the author chain ids that carry one of these UniProt accessions (one, or several joined by commas for a complex) */
export function chainsFor(acc: Record<string, string>, uniprot: string): string[] {
  const want = new Set(uniprot.split(',').map(base).filter(Boolean))
  return Object.keys(acc).filter((c) => want.has(acc[c]))
}

/** the author chain ids of the polymer entities whose reference sequence is one of these UniProt accessions */
export function chainsOf(text: string, uniprot: string): string[] {
  return chainsFor(accessionsOf(text), uniprot)
}
