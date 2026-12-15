import { describe, expect, it } from 'vitest'
import { M124 } from './m124'
import { parse } from '../graph/parse'
import { boxContent, CONTENT, papersFor, sheetOffers, structureKey, structuresOf, type BoxContent, type Content } from './content'

const g = parse(M124)

describe('the box content', () => {
  it('covers every box in the drawing', () => {
    const missing = g.nodes.filter((n) => !boxContent(n)).map((n) => n.id)
    expect(missing).toEqual([])
  })
  it('lists only Dawson-authored lab papers, at most 10 a box, all in the paper table', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      expect(b.papers.length, label).toBeLessThanOrEqual(10)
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
  it('names Asic1 and GBA as the drawing does in every box text, and leaves paper titles as PubMed has them', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      for (const t of [b.fullName ?? '', b.note, b.description]) expect(t, label).not.toMatch(/ASIC1a|GBA1/)
    }
    expect(CONTENT.papers['27820820'].title).toMatch(/^ASIC1a Deficient Mice/)
    expect(CONTENT.papers['29311330'].title).toMatch(/^GBA1 deficiency/)
  })
  it('fits the hover note and the sheet', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      expect(b.note.length, `${label}: ${b.note}`).toBeLessThanOrEqual(70)
      expect(b.description.split(/\s+/).length, label).toBeLessThanOrEqual(50)
    }
  })
  it('names real structures', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      for (const p of structuresOf(b)) {
        expect(p.id, label).toMatch(/^[1-9][A-Z0-9]{3}$/)
        for (const a of p.uniprot.split(',')) expect(a.trim(), label).toMatch(/^[OPQ][0-9][A-Z0-9]{3}[0-9]$|^[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}$/)
      }
    }
  })
  it('gives every structure what the sheet shows, and a name for each of its proteins', () => {
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      for (const p of structuresOf(b)) {
        for (const f of ['id', 'uniprot', 'gene', 'title', 'method', 'chains'] as const) expect(typeof p[f] === 'string' && p[f].trim().length > 0, `${label} ${p.id} ${f}`).toBe(true)
        if (p.resolution !== null && p.resolution !== undefined) expect(p.resolution, label).toBeGreaterThan(0)
        // the colour key names a several-protein structure's proteins by these, in the same order
        expect(p.gene.split(',').length, `${label} ${p.id} gene`).toBe(p.uniprot.split(',').length)
      }
    }
  })
  it('names each structure on the switch when a box has several', () => {
    let several = 0
    for (const [label, b] of Object.entries(CONTENT.boxes)) {
      const list = structuresOf(b)
      if (list.length < 2) continue
      several++
      const names = list.map((p) => p.label)
      expect(names.every((n) => !!n), label).toBe(true)
      expect(new Set(names).size, label).toBe(names.length)
    }
    expect(several).toBeGreaterThan(0)
    expect(structuresOf(CONTENT.boxes['TNF-α, IL-1α, C1q']).map((p) => p.label)).toEqual(['TNF-α', 'IL-1α', 'C1q'])
  })
  it('sorts a box’s papers newest first', () => {
    for (const n of g.nodes) {
      const ys = papersFor(n).map((p) => p.year)
      expect(ys, n.id).toEqual([...ys].sort((a, b) => b - a))
    }
  })
})

describe('looking a box up', () => {
  const box = (note: string, extra: Partial<BoxContent> = {}): BoxContent => ({ kind: 'protein', fullName: null, note, description: '', sources: [], papers: [], pdb: null, ...extra }) as BoxContent
  const c: Content = { boxes: { Parkin: box('the original'), 'Parkin~p': box('the marked copy') }, papers: {} } as unknown as Content
  it('finds a marked copy by its own id before its shared name', () => {
    expect(boxContent({ id: 'Parkin~p', label: 'Parkin' }, c)!.note).toBe('the marked copy')
    expect(boxContent({ id: 'Parkin', label: 'Parkin' }, c)!.note).toBe('the original')
  })
  it('gives the drawing’s marked copies their own texts', () => {
    for (const id of ['α-Syn~p', 'Parkin~p']) {
      const n = g.nodes.find((x) => x.id === id)!
      expect(boxContent(n)!.note, id).not.toBe(boxContent({ id: n.label, label: n.label })!.note)
    }
  })
  it('keys a structure by its entry and its protein, so two proteins in one entry are two structures', () => {
    expect(structureKey({ id: '9CE3', uniprot: 'Q92574,P49815' })).not.toBe(structureKey({ id: '9CE3', uniprot: 'P49815' }))
    expect(structureKey({ id: '9CE3', uniprot: 'P49815' })).toBe(structureKey({ id: '9CE3', uniprot: 'P49815' }))
  })
  it('says in the hover note only what the sheet really holds', () => {
    const pdb = { id: '1ABC', uniprot: 'P1', gene: 'X', title: '', method: '', resolution: null, chains: '', why: '' }
    const d: Content = { boxes: { A: box('', { papers: [1], pdb }), B: box('', { papers: [1] }), C: box('', { pdb }), D: box('') }, papers: {} } as unknown as Content
    expect(sheetOffers({ id: 'A', label: 'A' }, d)).toBe('its publications and structure')
    expect(sheetOffers({ id: 'B', label: 'B' }, d)).toBe('its lab publications')
    expect(sheetOffers({ id: 'C', label: 'C' }, d)).toBe('its structure')
    expect(sheetOffers({ id: 'D', label: 'D' }, d)).toBe('what it does')
  })
})
