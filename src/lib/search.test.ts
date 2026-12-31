import { describe, expect, it } from 'vitest'
import { CONTENT } from '../data/content'
import { M124 } from '../data/m124'
import { parse } from '../graph/parse'
import { keys, search, type Findable } from './search'

const g = parse(M124)
const count = new Map<string, number>()
for (const n of g.nodes) count.set(n.label, (count.get(n.label) ?? 0) + 1)
const items: Findable[] = g.nodes.map((n) => ({ id: n.id, label: n.label, sub: n.sub, kind: n.kind, where: (count.get(n.label) ?? 0) > 1 && !n.sub ? (n.g === 'glia' ? 'in glia' : 'in neurons') : null }))
const ids = (q: string) => search(q, items, CONTENT).map((h) => h.id)

describe('search', () => {
  it('spells Greek letters three ways', () => {
    expect(keys('α-Syn')).toEqual(['alphasyn', 'asyn'])
    for (const q of ['α-Syn', 'a-syn', 'alpha syn', 'asyn']) expect(ids(q)[0]).toBe('α-Syn')
  })
  it('puts a name that starts with the query first', () => {
    expect(ids('parp')[0]).toBe('PARP-1')
    expect(ids('mif')[0]).toBe('MIF')
  })
  it('finds both copies of a box, each with where it sits', () => {
    const h = search('NLRP3', items, CONTENT).filter((x) => x.label === 'NLRP3')
    expect(h.map((x) => x.where).sort()).toEqual(['in glia', 'in neurons'])
  })
  it('finds a box by its full name', () => {
    expect(ids('migration inhibitory')).toContain('MIF')
  })
  it('finds the boxes a lab paper is about, by PMID', () => {
    const pmid = String(CONTENT.boxes.MIF.papers[0])
    const h = search(pmid, items, CONTENT)
    expect(h.map((x) => x.id)).toContain('MIF')
    expect(h.find((x) => x.id === 'MIF')!.why).toBe(`PMID ${pmid}`)
    // and says which paper, so the sheet can mark it
    expect(h.find((x) => x.id === 'MIF')!.paper).toBe(pmid)
  })
  it('finds a paper by its DOI, written bare, as doi: or as a link', () => {
    const id = Object.keys(CONTENT.papers).find((k) => CONTENT.papers[k].doi && CONTENT.boxes.PAR?.papers.map(String).includes(k))!
    const d = CONTENT.papers[id].doi!
    for (const q of [d, 'doi:' + d, 'https://doi.org/' + d]) {
      const h = search(q, items, CONTENT).find((x) => x.id === 'PAR')
      expect(h, q).toBeDefined()
      expect(h!.paper).toBe(id)
      expect(h!.why).toBe(`DOI ${d}`)
    }
  })
  it('finds a paper by words from its title', () => {
    const id = String(CONTENT.boxes.MIF.papers[0])
    const words = CONTENT.papers[id].title.split(/\s+/).slice(1, 4).join(' ')
    const h = search(words, items, CONTENT).find((x) => x.id === 'MIF')
    expect(h, words).toBeDefined()
    expect(h!.paper).toBeDefined()
  })
  it('finds boxes by an author of their papers', () => {
    const h = search('Kam', items, CONTENT)
    expect(h.length).toBeGreaterThan(0)
    expect(h.every((x) => x.why === null || /^Kam/.test(x.why))).toBe(true)
  })
  it('lists boxes found by an author newest paper first', () => {
    const years = search('Kam', items, CONTENT).filter((x) => x.rank === 6).map((x) => x.year!)
    expect(years.length).toBeGreaterThan(1)
    expect([...years].sort((a, b) => b - a)).toEqual(years)
  })
  it('finds words from what a box does', () => {
    expect(ids('parthanatos')).toContain('MIF')
  })
  it('lists a paper found by author once, with its title and how many boxes list it', () => {
    const rows = search('Kam', items, CONTENT).filter((h) => h.why?.startsWith('Kam'))
    // every paper with a Kam author on any box, once each
    const want = new Set<string>()
    const boxesOf = new Map<string, number>()
    for (const it of items) {
      const c = CONTENT.boxes[it.id] ?? CONTENT.boxes[it.label]
      for (const id of c?.papers ?? []) {
        const p = CONTENT.papers[String(id)]
        if (!p || !p.authors.split(/,\s*|\s*…\s*/).some((a) => /^kam/i.test(a.trim()))) continue
        want.add(String(id))
        boxesOf.set(String(id), (boxesOf.get(String(id)) ?? 0) + 1)
      }
    }
    expect(rows.map((h) => h.paper).sort()).toEqual([...want].sort())
    expect(new Set(rows.map((h) => h.key)).size).toBe(rows.length)
    for (const h of rows) {
      const n = boxesOf.get(h.paper!)!
      expect(h.why).toMatch(n === 1 ? / · [^\d]/ : new RegExp(` · ${n} boxes$`))
      expect(CONTENT.papers[h.paper!].title.startsWith(h.label.replace(/…$/, ''))).toBe(true)
    }
    // more than one paper, so the list really groups rather than finding a single one
    expect(rows.length).toBeGreaterThan(1)
  })
  it('gives nothing for an empty or symbol-only query', () => {
    expect(search('', items, CONTENT)).toEqual([])
    expect(search('  - ', items, CONTENT)).toEqual([])
  })
})

describe('forgiving search', () => {
  it('ignores accents', () => {
    expect(ids('synucléin')).toEqual(ids('synuclein'))
    expect(ids('synuclein').length).toBeGreaterThan(0)
  })
  it('reads "PMID 30385548" as the number', () => {
    expect(ids('PMID 30385548')).toEqual(ids('30385548'))
    expect(ids('pmid:30385548')).toEqual(ids('30385548'))
    expect(ids('30385548').length).toBeGreaterThan(0)
  })
  it('a Greek letter typed as one finds only names with that letter', () => {
    const all = [...new Set(Object.keys(CONTENT.boxes))].map((l) => ({ id: l, label: l.split('~')[0], where: null, kind: 'mol' }))
    for (const [letter, word] of [['α', 'alpha'], ['β', 'beta'], ['κ', 'kappa']]) {
      const text = (id: string) => (id + ' ' + (CONTENT.boxes[id].fullName ?? '') + ' ' + CONTENT.boxes[id].note + ' ' + CONTENT.boxes[id].description).toLowerCase()
      const found = search(letter, all, CONTENT).filter((h) => h.kind !== 'paper')
      for (const h of found) expect(text(h.id).includes(letter) || text(h.id).includes(word), `${letter} found ${h.id}`).toBe(true)
    }
  })
  it('doesn’t list every name with a b in it for "β"', () => {
    const withB = g.nodes.filter((n) => /b/i.test(n.label) && !/^b/i.test(n.label)).length
    expect(withB).toBeGreaterThan(0)
    expect(ids('β').length).toBeLessThan(withB)
  })
})
