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

export type PaperRef = Paper & { pmid: string }

/** a box's lab papers (a Dawson an author), newest first; ties keep the order they were listed in */
export function papersFor(n: { id: string; label: string }, c: Content = CONTENT): PaperRef[] {
  const b = boxContent(n, c)
  if (!b) return []
  const out: PaperRef[] = []
  for (const id of b.papers) {
    const p = c.papers[String(id)]
    if (p && p.dawson) out.push({ ...p, pmid: String(id) })
  }
  return out.map((p, i) => ({ p, i })).sort((a, b) => b.p.year - a.p.year || a.i - b.i).map((x) => x.p)
}

export const pubmedUrl = (pmid: string) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
export const doiUrl = (doi: string) => `https://doi.org/${doi}`
export const rcsbUrl = (id: string) => `https://www.rcsb.org/structure/${id}`
