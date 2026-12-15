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

/**
 * The state in an address. `resolve` turns the written box into a box id, or null for none: links written by hand
 * ("#sel=nlrp3") can name a box loosely, so the caller decides what they mean.
 */
export function readHash(hash: string, resolve?: (id: string) => string | null): UrlState {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  const sel = p.get('sel')
  const flow = p.get('flow') as DirMode | null
  const theme = p.get('theme')
  return {
    sel: sel ? (resolve ? resolve(sel) : sel) : null,
    flow: flow && FLOWS.includes(flow) ? flow : 'auto',
    theme: theme === 'light' || theme === 'blueprint' ? theme : null,
    print: p.get('print') === '1',
  }
}

/**
 * The box a hand-written address means: the id itself, then the id in any case, then the first box with that name
 * (NLRP3 is drawn twice, as NLRP3~g and NLRP3~n).
 */
export function resolveBox(nodes: readonly { id: string; label: string }[], raw: string): string | null {
  const w = raw.trim()
  if (!w) return null
  if (nodes.some((n) => n.id === w)) return w
  const low = w.toLowerCase()
  return (nodes.find((n) => n.id.toLowerCase() === low) ?? nodes.find((n) => n.label.toLowerCase() === low))?.id ?? null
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
