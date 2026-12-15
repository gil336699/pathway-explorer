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
  /** each chain its own colour (the default), or each protein */
  colorBy?: 'chain' | 'molecule'
}

const cache = new Map<string, Promise<string>>()
/** a server that never answers would leave the sheet saying "Loading" for good */
export const FETCH_TIMEOUT_MS = 20000

/** the entry's mmCIF text, fetched once per page; a failure is said in plain words and isn't kept */
export function fetchCif(id: string): Promise<string> {
  const key = id.toUpperCase()
  let p = cache.get(key)
  if (!p) {
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS)
    p = (async () => {
      let status = 0
      try {
        const r = await fetch(`https://files.rcsb.org/download/${key}.cif`, { signal: ctl.signal })
        status = r.status
        if (!r.ok) throw new Error(`The RCSB PDB answered ${r.status} for ${key}.`)
        return await r.text()
      } catch (err) {
        if (status && !ctl.signal.aborted && err instanceof Error && err.message.startsWith('The RCSB PDB answered')) throw err
        // the browser's own words ("Failed to fetch", "signal is aborted") mean little to a reader
        throw new Error(ctl.signal.aborted ? `rcsb.org didn’t answer within ${FETCH_TIMEOUT_MS / 1000} s.` : 'No answer from rcsb.org: check the connection.', { cause: err })
      } finally {
        clearTimeout(timer)
      }
    })()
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

const parsed = new Map<string, Loaded>()
const KEEP_PARSED = 4

/**
 * `load`, kept for the last few boxes: a large entry takes a few hundred ms to parse on the page's thread, so going
 * back to a box doesn't parse it again. Text that can't be parsed is dropped, so trying again downloads it afresh.
 */
export function loadEntry(text: string, id: string, uniprot: string, colorBy: Loaded['colorBy'] = 'chain'): Loaded {
  const key = id.toUpperCase() + ':' + uniprot
  let l = parsed.get(key)
  if (l) {
    parsed.delete(key) // most recently used last
  } else {
    try {
      l = load(text, id, uniprot)
    } catch (err) {
      cache.delete(id.toUpperCase())
      throw err
    }
  }
  parsed.set(key, l)
  while (parsed.size > KEEP_PARSED) parsed.delete(parsed.keys().next().value!)
  return { ...l, colorBy }
}

/** Molecule Studio's settings for the protein alone, each chain in its own colour (Goodsell's roles palette) */
export function appearanceFor(l: Loaded): Appearance {
  return {
    ...DEFAULT_APPEARANCE,
    colorBy: l.colorBy ?? 'chain',
    showLigands: false,
    showIons: false,
    showWater: false,
    showLipids: false,
    showHydrogen: false,
    assembly: l.assembly,
  }
}
