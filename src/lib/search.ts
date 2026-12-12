// Find a box by what it is called, what it stands for, or a paper about it (a PMID or an author's name).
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
  /** why it matched, when it was not by name: "PMID 38552851", "paper by Kam TI" */
  why: string | null
  rank: number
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
  // "PMID 30385548" or "pmid:30385548" is the number
  const q = query.trim().replace(/^pmid[\s:]*(?=\d)/i, '')
  if (!q) return []
  const [qa, qb] = keys(q)
  if (!qa && !qb) return []
  const hits = new Map<string, Hit>()
  const add = (it: Findable, rank: number, why: string | null) => {
    const h = hits.get(it.id)
    if (!h || rank < h.rank) hits.set(it.id, { id: it.id, label: it.label, sub: it.sub ?? null, kind: it.kind, where: it.where, why, rank })
  }
  const pmid = /^\d{6,9}$/.test(q) ? q : null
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
      if (pmid && String(id) === pmid) add(it, 2, `PMID ${pmid}`)
      else if (q.length >= 3 && !pmid) {
        const au = p.authors.split(/,\s*|\s+…\s+|\s*…\s*/).find((a) => keys(a)[0].startsWith(qa))
        if (au) add(it, 6, `paper by ${au.trim()}`)
      }
    }
  }
  // ties: the plain box before its marked copy (α-Syn before α-Syn p-Y39), steps before treatments, short before long
  const order = (h: Hit) => [h.rank, h.sub ? 1 : 0, h.kind === 'drug' ? 1 : 0, h.label.length] as const
  return [...hits.values()]
    .sort((x, y) => {
      const a = order(x), b = order(y)
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
      return x.label.localeCompare(y.label) || (x.where ?? '').localeCompare(y.where ?? '')
    })

}
