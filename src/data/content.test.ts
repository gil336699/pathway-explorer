import { describe, expect, it } from 'vitest'
import { M124 } from './m124'
import { parse } from '../graph/parse'
import { boxContent, CONTENT, papersFor } from './content'

const g = parse(M124)

describe('the box content', () => {
  it('covers every box in the drawing', () => {
    const missing = g.nodes.filter((n) => !boxContent(n)).map((n) => n.id)
    expect(missing).toEqual([])
  })
  it('lists only Dawson-authored lab papers, at most 8 a box, all in the paper table', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      expect(b.papers.length, label).toBeLessThanOrEqual(8)
      for (const id of b.papers) {
        const p = CONTENT.papers[String(id)]
        expect(p, `${label} ${id}`).toBeDefined()
        expect(p.dawson, `${label} ${id}`).toMatch(/^(TM|VL|TM\+VL)$/)
      }
      for (const id of b.sources) expect(CONTENT.papers[String(id)], `${label} source ${id}`).toBeDefined()
    }
  })
  it('keeps PubMed titles as written, with no trailing period, and real years and DOIs', () => {
    for (const [id, p] of Object.entries(CONTENT.papers)) {
      // a PubMed id, or a preprint PubMed hasn't indexed, keyed by its own DOI
      if (id.startsWith('doi:')) expect(id, id).toBe('doi:' + p.doi)
      else expect(id).toMatch(/^\d{6,9}$/)
      if (id.startsWith('doi:')) expect(p.preprint, id).toBe(true)
      // a server's paper is always marked as a preprint, so the sheet says "not yet peer reviewed"
      if (/rxiv/i.test(p.journal)) expect(p.preprint, id).toBe(true)
      expect(p.title.length, id).toBeGreaterThan(10)
      expect(p.title.endsWith('.'), id).toBe(false)
      expect(p.year, id).toBeGreaterThanOrEqual(1980)
      expect(p.year, id).toBeLessThanOrEqual(2026)
      if (p.doi) expect(p.doi, id).toMatch(/^10\.\d{4,9}\//)
    }
  })
  it('fits the hover note and the sheet', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      expect(b.note.length, `${label}: ${b.note}`).toBeLessThanOrEqual(70)
      expect(b.description.split(/\s+/).length, label).toBeLessThanOrEqual(50)
    }
  })
  it('names real structures', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      if (!b.pdb) continue
      expect(b.pdb.id, label).toMatch(/^[1-9][A-Z0-9]{3}$/)
      for (const a of b.pdb.uniprot.split(',')) expect(a.trim(), label).toMatch(/^[OPQ][0-9][A-Z0-9]{3}[0-9]$|^[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}$/)
    }
  })
  it('sorts a box’s papers newest first', () => {
    for (const n of g.nodes) {
      const ys = papersFor(n).map((p) => p.year)
      expect(ys, n.id).toEqual([...ys].sort((a, b) => b - a))
    }
  })
})
