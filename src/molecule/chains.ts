// Which chains of a PDB entry are the box's protein: the polymer entities whose reference sequence (UniProt) is
// the one named in the content, read from the entry's own mmCIF, so no second request is needed.

import { readCif } from '../../vendor/molecule-studio/src/molecule/mmcif'

/** a CIF category as rows of name to value (readCif makes single-row categories into one-row loops) */
function table(cif: ReturnType<typeof readCif>, cat: string): Record<string, string>[] {
  const loop = cif.loops.get(cat)
  return loop ? loop.rows.map((r) => Object.fromEntries(loop.fields.map((f, i) => [f, r[i]]))) : []
}

/** the author chain ids of the polymer entities whose reference sequence is one of these UniProt accessions
 * (one, or several joined by commas for a complex) */
export function chainsOf(text: string, uniprot: string): string[] {
  const cif = readCif(text)
  const want = new Set(uniprot.toUpperCase().split(',').map((a) => a.trim()).filter(Boolean))
  const entities = new Set(
    table(cif, '_struct_ref').filter((r) => want.has((r.pdbx_db_accession ?? '').toUpperCase())).map((r) => r.entity_id),
  )
  const out: string[] = []
  for (const r of table(cif, '_entity_poly')) {
    if (!entities.has(r.entity_id)) continue
    for (const c of (r.pdbx_strand_id ?? '').split(',')) if (c.trim()) out.push(c.trim())
  }
  return out
}
