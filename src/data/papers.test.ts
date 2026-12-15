import { describe, expect, it } from 'vitest'
import { CONTENT, paperUrl, papersFor, type Content } from './content'

const content: Content = {
  boxes: { NOD2: { kind: 'protein', fullName: null, note: '', description: '', sources: [], pdb: null, papers: ['doi:10.1101/2024.02.19.580982', '12345678'] } },
  papers: {
    'doi:10.1101/2024.02.19.580982': { title: 'A preprint', authors: 'Seo BA … Ko HS', journal: 'bioRxiv', year: 2024, doi: '10.1101/2024.02.19.580982', dawson: 'TM+VL', preprint: true },
    '12345678': { title: 'A paper', authors: 'Dawson TM', journal: 'Science', year: 2020, doi: '10.1/x', dawson: 'TM' },
  },
}

describe('lab papers', () => {
  it('lists a preprint by its DOI, with no PubMed id, linked to its DOI', () => {
    const [pre, paper] = papersFor({ id: 'NOD2', label: 'NOD2' }, content)
    expect(pre).toMatchObject({ id: 'doi:10.1101/2024.02.19.580982', pmid: null, preprint: true })
    expect(paperUrl(pre)).toBe('https://doi.org/10.1101/2024.02.19.580982')
    expect(paper).toMatchObject({ id: '12345678', pmid: '12345678' })
    expect(paperUrl(paper)).toBe('https://pubmed.ncbi.nlm.nih.gov/12345678/')
  })

  const has = (label: string, key: string) => papersFor({ id: label, label }).some((p) => p.id === key)

  it("lists the lab's two preprints on the boxes their findings drew", () => {
    for (const b of ['NOD2', 'RIPK2', 'Microglia activation']) expect(has(b, 'doi:10.1101/2024.02.19.580982'), b).toBe(true)
    for (const b of ['Neurotoxic reactive astrocytes', 'Release lysosomal contents', 'pH', 'Asic1 activation']) expect(has(b, 'doi:10.64898/2026.01.06.697893'), b).toBe(true)
    expect(Object.values(CONTENT.papers).filter((p) => p.preprint).every((p) => p.journal === 'bioRxiv')).toBe(true)
  })

  it('lists the five papers Gil added on 15 Dec 2026 on their boxes', () => {
    const added: [string, string][] = [
      ['Autosomal dominant PD', '20729864'],
      ['Nitrative oxidative stress', '1715581'],
      ['Nitrative oxidative stress', '8943206'],
      ['PAR', '21825151'],
      ['PARP inhibitors', '27053772'],
    ]
    for (const [box, pmid] of added) expect(has(box, pmid), `${box} ${pmid}`).toBe(true)
  })
})
