import { describe, expect, it } from 'vitest'
import { kindOf, type BoxContent, type Content } from './content'

const box = (kind: string): BoxContent => ({ kind, fullName: null, note: '', description: '', sources: [], pdb: null, papers: [] })
const content: Content = { boxes: { PAR: box('molecule'), 'cGAS inhibitors': box('drug'), 'Parkin~p': box('protein') }, papers: {} }

describe('kindOf', () => {
  it("names a box by its text's kind, not by the shape it is drawn in", () => {
    // PAR is drawn in a frame like the proteins, but it is a polymer
    expect(kindOf({ id: 'PAR', label: 'PAR', kind: 'mol' }, content)).toBe('molecule')
  })
  it('calls a drug a treatment, and finds a copy by its own id first', () => {
    expect(kindOf({ id: 'cGAS inhibitors', label: 'cGAS inhibitors', kind: 'drug' }, content)).toBe('treatment')
    expect(kindOf({ id: 'Parkin~p', label: 'Parkin', kind: 'mol' }, content)).toBe('protein')
  })
  it('falls back to the shape for a box without a text', () => {
    expect(kindOf({ id: 'X', label: 'X', kind: 'hub' }, content)).toBe('key step')
    expect(kindOf({ id: 'Y', label: 'Y', kind: 'text' }, content)).toBe('process')
  })
})
