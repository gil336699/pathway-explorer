// The view's state in the address, so a link (or the print tab) opens on the same box, flow and look:
// #sel=MIF&flow=TB&theme=blueprint. Unknown or bad values are dropped, never thrown on.

import type { DirMode } from '../view/drawingView'

export type Theme = 'light' | 'blueprint'

export interface UrlState {
  sel: string | null
  flow: DirMode
  theme: Theme | null
  /** opened to print: print once the drawing is laid out */
  print: boolean
}

const FLOWS: DirMode[] = ['auto', 'LR', 'TB']

export function readHash(hash: string, known?: (id: string) => boolean): UrlState {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  const sel = p.get('sel')
  const flow = p.get('flow') as DirMode | null
  const theme = p.get('theme')
  return {
    sel: sel && (!known || known(sel)) ? sel : null,
    flow: flow && FLOWS.includes(flow) ? flow : 'auto',
    theme: theme === 'light' || theme === 'blueprint' ? theme : null,
    print: p.get('print') === '1',
  }
}

export function writeHash(s: Partial<UrlState>): string {
  const p = new URLSearchParams()
  if (s.sel) p.set('sel', s.sel)
  if (s.flow && s.flow !== 'auto') p.set('flow', s.flow)
  if (s.theme) p.set('theme', s.theme)
  if (s.print) p.set('print', '1')
  const q = p.toString()
  return q ? '#' + q : ''
}

/** whether an address hash holds the view's state (or is empty), as opposed to a link to a part of the page (#sheet) */
export const isStateHash = (hash: string): boolean => /^#?$/.test(hash) || /(?:^#?|&)(?:sel|flow|theme|print)=/.test(hash)
