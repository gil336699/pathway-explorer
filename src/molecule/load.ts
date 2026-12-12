// Fetching an entry and choosing what of it to draw: the box's own protein, its chains from the entry's first
// biological assembly, with ligands, ions, water and partner proteins taken away. Plain TypeScript (no WebGL), so
// it can be tested.

import { DEFAULT_APPEARANCE, type Appearance } from '../../vendor/molecule-studio/src/molecule/appearance'
import { parseStructure } from '../../vendor/molecule-studio/src/molecule/mmcif'
import { KIND, type Structure } from '../../vendor/molecule-studio/src/molecule/structure'
import { chainsOf } from './chains'

export interface Loaded {
  s: Structure
  /** 1 for the atoms drawn: protein atoms in the chains that carry the UniProt accession */
  only: Uint8Array
  chains: string[]
  assembly: string
}

const cache = new Map<string, Promise<string>>()

/** the entry's mmCIF text, fetched once per page */
export function fetchCif(id: string): Promise<string> {
  const key = id.toUpperCase()
  let p = cache.get(key)
  if (!p) {
    p = fetch(`https://files.rcsb.org/download/${key}.cif`).then((r) => {
      if (!r.ok) throw new Error(`The RCSB PDB answered ${r.status} for ${key}.`)
      return r.text()
    })
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return p
}

export function load(text: string, id: string, uniprot: string): Loaded {
  const s = parseStructure(text, `${id}.cif`)
  let chains = uniprot ? chainsOf(text, uniprot) : []
  const chainIdx = new Set<number>()
  s.chains.forEach((c, i) => {
    if (chains.includes(c.id)) chainIdx.add(i)
  })
  // no match (an entry without a UniProt reference): draw all the protein
  if (!chainIdx.size) {
    s.chains.forEach((_, i) => chainIdx.add(i))
    chains = s.chains.map((c) => c.id)
  }
  const only = new Uint8Array(s.atomCount)
  for (let i = 0; i < s.atomCount; i++) only[i] = s.kind[i] === KIND.protein && chainIdx.has(s.chain[i]) ? 1 : 0
  // the first biological assembly that holds one of the chains
  const asm = s.assemblies.find((a) => a.groups.some((g) => g.chains.some((c) => chains.includes(c))))
  return { s, only, chains, assembly: asm?.id ?? '' }
}

/** Molecule Studio's settings for the protein alone, each chain in its own colour (Goodsell's roles palette) */
export function appearanceFor(l: Loaded): Appearance {
  return {
    ...DEFAULT_APPEARANCE,
    colorBy: 'chain',
    showLigands: false,
    showIons: false,
    showWater: false,
    showLipids: false,
    showHydrogen: false,
    assembly: l.assembly,
  }
}
