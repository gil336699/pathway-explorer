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
  it('returns every match, not just the first few', () => {
    const kam = search('Kam', items, CONTENT).filter((h) => h.why?.startsWith('Kam'))
    expect(kam.length).toBeGreaterThan(12)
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
  it('doesn’t list every name with a b in it for "β"', () => {
    const withB = g.nodes.filter((n) => /b/i.test(n.label) && !/^b/i.test(n.label)).length
    expect(withB).toBeGreaterThan(0)
    expect(ids('β').length).toBeLessThan(withB)
  })
})
