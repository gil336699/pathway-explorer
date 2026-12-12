// What the detail sheet says about each box: a note for the hover card, a description, the lab's papers and a
// structure to turn. Written per label, so the two copies of a box (in glia and in neurons) share it.
// The text is a draft under The Dawson Lab's name until the lab approves it (see DRAFT).

import raw from './m124.content.json'

export interface Paper {
  title: string
  authors: string
  journal: string
  year: number
  doi: string | null
  /** which Dawson is an author: TM, VL or TM+VL; null for a source by others */
  dawson: string | null
  /** the lab's own post about the paper, when one is verified */
  labPost?: string | null
  /** a preprint PubMed doesn't index, keyed by its DOI ("doi:10.1101/…"); `journal` names the server */
  preprint?: boolean
}

export interface Pdb {
  id: string
  /** one accession, or several joined by commas for a complex (all its proteins are drawn) */
  uniprot: string
  gene: string
  title: string
  method: string
  resolution: number | null
  /** what the biological assembly holds for this protein, e.g. "homotrimer" */
  chains: string
  why: string
}

/**
 * One structure as the turntable draws it: an entry can hold several of the drawing's proteins (TSC1 + TSC2 and
 * TSC2 both use 9CE3), so the UniProt accession is part of it. The viewer is keyed by this, so it starts afresh.
 */
export const structureKey = (p: Pick<Pdb, 'id' | 'uniprot'>) => p.id + ':' + p.uniprot

export interface BoxContent {
  kind: string
  fullName: string | null
  /** one line for the hover card */
  note: string
  description: string
  sources: (string | number)[]
  pdb: Pdb | null
  papers: (string | number)[]
}

export interface Content {
  boxes: Record<string, BoxContent>
  papers: Record<string, Paper>
}

export const CONTENT = raw as unknown as Content

/** true while the text waits for the lab's approval; shown on the sheet and in print */
export const DRAFT = true

/** a box's text: by its own id first (the phosphorylated copies, α-Syn~p and Parkin~p, have their own), then by label */
export function boxContent(n: { id: string; label: string }, c: Content = CONTENT): BoxContent | undefined {
  return c.boxes[n.id] ?? c.boxes[n.label]
}

/** the drawing's own name for a box's shape: what a box without a text is called */
export const shapeKind = (n: { kind: string }) =>
  n.kind === 'drug' ? 'treatment' : n.kind === 'mol' ? 'protein' : n.kind === 'hub' ? 'key step' : 'process'

/**
 * What a box is, for the sheet's kind line and screen readers: the text's own kind when it has one (PAR is a
 * molecule, not a protein, though it is drawn in a frame like one), else the drawing's name for its shape.
 */
export function kindOf(n: { id: string; label: string; kind: string }, c: Content = CONTENT): string {
  const k = boxContent(n, c)?.kind
  if (!k) return shapeKind(n)
  return k === 'drug' ? 'treatment' : k
}

/** what a box's detail sheet holds beyond its text, for the hover note: "its papers and structure" */
export function sheetOffers(n: { id: string; label: string }, c: Content = CONTENT): string {
  const b = boxContent(n, c)
  const papers = !!b && b.papers.length > 0, structure = !!b?.pdb
  return papers && structure ? 'its papers and structure' : papers ? 'its lab papers' : structure ? 'its structure' : 'what it does'
}

/** a paper's key and its PubMed id: null for a preprint, which is keyed by its DOI */
export type PaperRef = Paper & { id: string; pmid: string | null }

export const pmidOf = (id: string): string | null => (/^\d{6,9}$/.test(id) ? id : null)

/** a box's lab papers (a Dawson an author), newest first; ties keep the order they were listed in */
export function papersFor(n: { id: string; label: string }, c: Content = CONTENT): PaperRef[] {
  const b = boxContent(n, c)
  if (!b) return []
  const out: PaperRef[] = []
  for (const id of b.papers) {
    const p = c.papers[String(id)]
    if (p && p.dawson) out.push({ ...p, id: String(id), pmid: pmidOf(String(id)) })
  }
  return out.map((p, i) => ({ p, i })).sort((a, b) => b.p.year - a.p.year || a.i - b.i).map((x) => x.p)
}

export const pubmedUrl = (pmid: string) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
export const doiUrl = (doi: string) => `https://doi.org/${doi}`
/** where a paper's title links: its PubMed page, else its DOI (a preprint) */
export const paperUrl = (p: { pmid: string | null; doi: string | null }) => (p.pmid ? pubmedUrl(p.pmid) : p.doi ? doiUrl(p.doi) : undefined)
export const rcsbUrl = (id: string) => `https://www.rcsb.org/structure/${id}`
