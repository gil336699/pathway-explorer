// Fetching an entry and choosing what of it to draw: the box's own protein, its chains from the entry's first
// biological assembly, with ligands, ions, water and partner proteins taken away. Plain TypeScript (no WebGL), so
// it can be tested.

import { DEFAULT_APPEARANCE, type Appearance } from '../../vendor/molecule-studio/src/molecule/appearance'
import { parseStructure } from '../../vendor/molecule-studio/src/molecule/mmcif'
import { KIND, type Structure } from '../../vendor/molecule-studio/src/molecule/structure'
import { accessionsOf, chainsFor } from './chains'

export interface Loaded {
  s: Structure
  /** 1 for the atoms drawn: protein atoms in the chains that carry the UniProt accession */
  only: Uint8Array
  chains: string[]
  assembly: string
  /** each chain its own colour (the default), or each protein */
  colorBy?: 'chain' | 'molecule'
  /** each polymer chain's reference accessions, UniProt first */
  acc: Record<string, string[]>
  /** the colour key's name for a chain's protein, when the box names several proteins ("NLRP3", "NEK7") */
  names?: Record<string, string>
}

/**
 * Limits on a download, in ms: rcsb.org must start answering within `headers`, and then never go quiet for `idle`.
 * A large assembly on a slow link (6BCX is 2.7 MB on the wire) takes longer than any fixed limit, but it keeps
 * arriving; only a stalled download is given up.
 */
export const LIMITS = { headers: 20000, idle: 15000 }

class ServerSaid extends Error {}

/** said when a download nobody is waiting for any more is called off */
export const CALLED_OFF = 'called off'

async function download(key: string, ctl: AbortController): Promise<string> {
  let why: 'headers' | 'idle' | null = null
  let timer = setTimeout(() => {
    why = 'headers'
    ctl.abort()
  }, LIMITS.headers)
  const quiet = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      why = 'idle'
      ctl.abort()
    }, LIMITS.idle)
  }
  try {
    const r = await fetch(`https://files.rcsb.org/download/${key}.cif`, { signal: ctl.signal })
    if (!r.ok) throw new ServerSaid(`The RCSB PDB answered ${r.status} for ${key}.`)
    if (!r.body) return await r.text()
    quiet()
    const reader = r.body.getReader()
    const dec = new TextDecoder()
    let text = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      text += dec.decode(value, { stream: true })
      quiet()
    }
    return text + dec.decode()
  } catch (err) {
    if (err instanceof ServerSaid) throw err
    // the browser's own words ("Failed to fetch", "signal is aborted") mean little to a reader
    if (why === 'headers') throw new Error(`rcsb.org didn’t answer within ${LIMITS.headers / 1000} s.`, { cause: err })
    if (why === 'idle') throw new Error(`The download from rcsb.org stopped for ${LIMITS.idle / 1000} s.`, { cause: err })
    if (ctl.signal.aborted) throw new Error(CALLED_OFF, { cause: err })
    throw new Error('No answer from rcsb.org: check the connection.', { cause: err })
  } finally {
    clearTimeout(timer)
  }
}

interface Job {
  text: Promise<string>
  ctl: AbortController
  users: number
}
const inflight = new Map<string, Job>()

export interface CifRequest {
  text: Promise<string>
  /** this viewer no longer wants it; the download stops once no viewer does */
  release(): void
}

/**
 * The entry's mmCIF text. Viewers asking for the same entry at once share one download, and a download nobody wants
 * any more (the reader moved on to another box) is called off, so it doesn't slow the one they want. The text isn't
 * kept: the parse cache holds the last few structures, and rcsb.org lets the browser keep the file for an hour.
 */
export function fetchCif(id: string): CifRequest {
  const key = id.toUpperCase()
  let job = inflight.get(key)
  if (!job) {
    const ctl = new AbortController()
    const j: Job = { text: download(key, ctl), ctl, users: 0 }
    const done = () => {
      if (inflight.get(key) === j) inflight.delete(key)
    }
    j.text.then(done, done)
    inflight.set(key, j)
    job = j
  }
  const j = job
  j.users++
  let released = false
  return {
    text: j.text,
    release: () => {
      if (released) return
      released = true
      j.users--
      if (j.users === 0 && inflight.get(key) === j) {
        inflight.delete(key)
        j.ctl.abort()
      }
    },
  }
}

export function load(text: string, id: string, uniprot: string): Loaded {
  const s = parseStructure(text, `${id}.cif`)
  const acc = accessionsOf(text)
  let chains = uniprot ? chainsFor(acc, uniprot) : []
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
  return { s, only, chains, assembly: asm?.id ?? '', acc }
}

const parsed = new Map<string, Loaded>()
const KEEP_PARSED = 4

/** whether a structure is parsed and kept, so showing it again needs no download */
export const isParsed = (id: string, uniprot: string): boolean => parsed.has(id.toUpperCase() + ':' + uniprot)

/**
 * `load`, kept for the last few boxes: a large entry takes a few hundred ms to parse on the page's thread, so going
 * back to a box doesn't parse it again. Text that can't be parsed is dropped, so trying again downloads it afresh.
 */
export function loadEntry(text: string, id: string, uniprot: string, colorBy: Loaded['colorBy'] = 'chain', genes = ''): Loaded {
  const key = id.toUpperCase() + ':' + uniprot
  let l = parsed.get(key)
  if (l) {
    parsed.delete(key) // most recently used last
  } else {
    if (!text) throw new Error(`${id} needs downloading again.`)
    try {
      l = load(text, id, uniprot)
    } catch (err) {
      // an HTML error page, an empty or a cut-off answer: the parser's own words are for developers
      throw new Error('rcsb.org sent something that isn’t a structure file. Try again later.', { cause: err })
    }
  }
  parsed.set(key, l)
  while (parsed.size > KEEP_PARSED) parsed.delete(parsed.keys().next().value!)
  return { ...l, colorBy, names: keyNames(l.acc, uniprot, genes) }
}

/**
 * For a box that names several proteins ("Q96P20,Q8TDX7" as "NLRP3,NEK7"), each chain's protein by the name the
 * caption uses, so the colour key matches it rather than giving the entry's long names ("Isoform 4 of Tuberin").
 */
export function keyNames(acc: Record<string, string[]>, uniprot: string, genes: string): Record<string, string> | undefined {
  const accs = uniprot.split(',').map((a) => a.trim().toUpperCase().replace(/-\d+$/, ''))
  const gs = genes.split(',').map((g) => g.trim())
  if (accs.length < 2 || gs.length !== accs.length) return undefined
  const out: Record<string, string> = {}
  for (const [c, list] of Object.entries(acc)) {
    const i = accs.findIndex((a) => list.includes(a))
    if (i >= 0 && gs[i]) out[c] = gs[i]
  }
  return out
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
