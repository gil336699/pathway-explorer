// Find a box by what it is called, what it stands for, or a paper about it (a PMID, DOI, title words or an author).
// Greek letters match as written, as the word (alpha) or as the Latin letter (a), so "a-syn" finds α-Syn.

import type { Content } from '../data/content'

export interface Findable {
  id: string
  label: string
  /** the note under the name, which tells copies apart: "p-Y39" */
  sub?: string | null
  /** where the box sits, for the two copies of a box: "in glia", "in neurons" */
  where: string | null
  kind: string
}

export interface Hit {
  id: string
  label: string
  sub: string | null
  kind: string
  where: string | null
  /** why it matched, when it was not by name: "PMID 38552851", "Kam TI, 2024" */
  why: string | null
  rank: number
  /** the paper it was found by, so the sheet can show which one */
  paper?: string
  /** that paper's year: papers found by author or title list newest first */
  year?: number
  /** a list key: a paper found by author or title is one row, whichever boxes list it */
  key?: string
}

const GREEK: Record<string, [string, string]> = { α: ['alpha', 'a'], β: ['beta', 'b'], γ: ['gamma', 'g'], κ: ['kappa', 'k'] }

/** two spellings of a text, Greek as the word and Greek as a letter, lower case with only letters and digits;
 * accents are dropped ("synucléin" is "synuclein") */
export function keys(s: string): [string, string] {
  const low = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const a = low.replace(/[αβγκ]/g, (c) => GREEK[c][0]).replace(/[^a-z0-9]/g, '')
  const b = low.replace(/[αβγκ]/g, (c) => GREEK[c][1]).replace(/[^a-z0-9]/g, '')
  return [a, b]
}

function words(s: string): string[][] {
  return s.split(/[\s,/+()-]+/).filter(Boolean).map((w) => keys(w))
}

/** every match, best first (the list shows the first few and says how many more) */
export function search(query: string, items: Findable[], content: Content): Hit[] {
  // "PMID 30385548" or "pmid:30385548" is the number; "doi:10.…" or a doi.org link is the DOI
  const q = query.trim().replace(/^pmid[\s:]*(?=\d)/i, '').replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '')
  if (!q) return []
  // a Greek letter typed as one means that letter: only its word is looked for, since as a Latin letter "β" would find
  // every name with a b in it
  const [qa, ql] = keys(q)
  const qb = /[αβγκ]/i.test(q) ? qa : ql
  if (!qa && !qb) return []
  const hits = new Map<string, Hit>()
  const add = (it: Findable, rank: number, why: string | null, paper?: { id: string; year: number }) => {
    const h = hits.get(it.id)
    const better = !h || rank < h.rank || (rank === h.rank && paper && h.year !== undefined && paper.year > h.year)
    if (better) hits.set(it.id, { id: it.id, label: it.label, sub: it.sub ?? null, kind: it.kind, where: it.where, why, rank, paper: paper?.id, year: paper?.year })
  }
  // a paper found by author or title is listed once, with its title and how many boxes list it
  const byPaper = new Map<string, { it: Findable; n: number; who: string | null; year: number; title: string }>()
  const pmid = /^\d{6,9}$/.test(q) ? q : null
  const doi = /^10\.\d{4,9}\//.test(q) ? keys(q)[0] : null
  /** a paper title cut to a few words for the list */
  const short = (t: string) => (t.length > 44 ? t.slice(0, 42).replace(/\s+\S*$/, '') + '…' : t)
  for (const it of items) {
    const [la, lb] = keys(it.label)
    // inside a name only from two letters on: "β" alone (b) would find every name with a b in it
    const has = (k: string, x: string) => x.length >= 2 && k.includes(x)
    if (la === qa || lb === qb || la === qb || lb === qa) add(it, 0, null)
    else if (la.startsWith(qa) || lb.startsWith(qb) || (qb && la.startsWith(qb))) add(it, 1, null)
    else if (words(it.label).some(([a, b]) => a.startsWith(qa) || b.startsWith(qb))) add(it, 2, null)
    else if (has(la, qa) || has(lb, qb)) add(it, 3, null)
    const c = content.boxes[it.id] ?? content.boxes[it.label]
    if (!c) continue
    if (c.fullName) {
      const [fa, fb] = keys(c.fullName)
      if (qa.length >= 3 && (fa.includes(qa) || fb.includes(qb))) add(it, 4, c.fullName)
    }
    // a word from what the box does ("parthanatos", "dopamine"), whole words of 4 letters or more
    if (qa.length >= 4 && !pmid && words(c.note + ' ' + c.description).some(([a]) => a.startsWith(qa))) add(it, 7, 'in its description')
    for (const id of c.papers) {
      const p = content.papers[String(id)]
      if (!p) continue
      const ref = { id: String(id), year: p.year }
      if (pmid) {
        if (String(id) === pmid) add(it, 2, `PMID ${pmid}`, ref)
      } else if (doi) {
        if (p.doi && keys(p.doi)[0] === doi) add(it, 2, `DOI ${p.doi}`, ref)
      } else if (q.length >= 3) {
        const au = p.authors.split(/,\s*|\s+…\s+|\s*…\s*/).find((a) => keys(a)[0].startsWith(qa))
        // words from the title, as a phrase: "iduna", "poly(ADP-ribose) drives", "nitric oxide"
        if (au || (qa.length >= 5 && keys(p.title)[0].includes(qa))) {
          const g = byPaper.get(ref.id)
          if (g) g.n++
          else byPaper.set(ref.id, { it, n: 1, who: au ? au.trim() : null, year: p.year, title: p.title })
        }
      }
    }
  }
  // one row a paper: its title, and its author and year; choosing it opens the first box that lists it
  for (const [id, g] of byPaper) {
    const where = g.n === 1 ? g.it.label : `${g.n} boxes`
    hits.set('paper:' + id, {
      id: g.it.id, key: 'paper:' + id, label: short(g.title), sub: null, kind: 'paper', where: null,
      why: `${g.who ? g.who + ', ' : ''}${g.year} · ${where}`, rank: 6, paper: id, year: g.year,
    })
  }
  // ties: papers newest first, then the plain box before its marked copy (α-Syn before α-Syn p-Y39), steps before
  // treatments, short before long
  const order = (h: Hit) => [h.rank, -(h.year ?? 0), h.sub ? 1 : 0, h.kind === 'drug' ? 1 : 0, h.label.length] as const
  return [...hits.values()]
    .sort((x, y) => {
      const a = order(x), b = order(y)
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
      return x.label.localeCompare(y.label) || (x.where ?? '').localeCompare(y.where ?? '')
    })

}
