// The colour key under a structure drawn in more than one colour, made by Molecule Studio's own legend code so it
// reads the same as a Molecule Studio sheet: one row per protein, a swatch for each of its chains.

import type { Colours } from '../../vendor/molecule-studio/src/molecule/appearance'
import { describeMolecule, legendRows, type LegendRow, type MoleculeInfo } from '../../vendor/molecule-studio/src/app/model'
import { KIND } from '../../vendor/molecule-studio/src/molecule/structure'
import { appearanceFor, type Loaded } from './load'

export type { LegendRow }

/**
 * The rows for what is drawn: the chosen protein chains that the biological assembly holds. Partner chains, chains
 * without protein atoms (DNA, ligand-only chains) and chains the assembly leaves out (5C1Z holds two parkin chains;
 * its assembly is one) are left out, since the turntable doesn't draw them. Empty when the picture has one colour,
 * which needs no key.
 */
export function legendFor(l: Loaded, colours: Colours): LegendRow[] {
  const info = describeMolecule(l.s)
  // as buildDrawList copies them: a chain shows once per operator of each assembly group that names it
  const asm = l.assembly ? l.s.assemblies.find((a) => a.id === l.assembly) : undefined
  const inAssembly = (id: string) => !asm || asm.groups.some((g) => g.operators.length > 0 && g.chains.includes(id))
  const drawn = (i: number) => {
    const id = l.s.chains[i].id
    return l.chains.includes(id) && inAssembly(id) && info.chains[i].kinds[KIND.protein] > 0
  }
  const hiddenChains = l.s.chains.flatMap((c, i) => (drawn(i) ? [] : [c.id]))
  // One row per protein name. The file may split one protein into molecules of the same name (4DQY's three PARP-1
  // fragments, 2HBQ's caspase-1 p20 and p10); a reader wants one row with a swatch per chain.
  const entities: MoleculeInfo['entities'] = []
  for (const e0 of info.entities) {
    // the caption's name for the protein, when the box names several ("NEK7", not "Serine/threonine-protein kinase Nek7")
    const n = l.names?.[e0.chains[0]?.id ?? '']
    const e = n ? { ...e0, name: n, base: n } : e0
    const same = entities.find((x) => x.base === e.base)
    if (same) same.chains = [...same.chains, ...e.chains].sort((a, b) => a.index - b.index)
    else entities.push({ ...e, chains: [...e.chains] })
  }
  const rows = legendRows(l.s, { ...info, entities }, { ...appearanceFor(l), hiddenChains }, undefined, 'colour', colours)
  return new Set(rows.flatMap((r) => r.colors)).size > 1 ? rows : []
}
