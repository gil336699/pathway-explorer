// Reads the pathway text format. One line per node or arrow:
//   A -> B         A leads to B
//   A -| B         A blocks B
//   A <- B         B leads to A
//   [loop]         after an arrow: it runs back against the flow (drawn dashed)
//   Name [kind]    box (default), mol (protein or gene), text (process), hub (key step), drug (blocker)
//   other tags     up, down (raised or lowered), sub=a note under the name, g=group
//   Name~2         the same name drawn as a separate node; the ~ part is hidden
//   # comment

export type Kind = 'box' | 'mol' | 'text' | 'hub' | 'drug'
export type EdgeType = 'act' | 'inh'

export interface SourceNode {
  id: string
  label: string
  kind: Kind
  g: string | null
  reg: 'up' | 'down' | null
  sub: string | null
}

export interface SourceEdge {
  s: string
  t: string
  type: EdgeType
  loop: boolean
}

export interface Graph {
  nodes: SourceNode[]
  edges: SourceEdge[]
  errors: string[]
}

const KINDS: Kind[] = ['box', 'mol', 'text', 'hub', 'drug']

type Attrs = Record<string, string | true>

function attrs(s: string): Attrs {
  const a: Attrs = {}
  for (const raw of s.split(',')) {
    const p = raw.trim()
    if (!p) continue
    const i = p.indexOf('=')
    if (i < 0) a[p.toLowerCase()] = true
    else a[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim()
  }
  return a
}

/** The label a node shows: its name without the ~copy suffix. */
export function labelOf(id: string): string {
  return id.split('~')[0].trim()
}

export function parse(text: string): Graph {
  const nodes = new Map<string, SourceNode>()
  const list: SourceNode[] = []
  const edges: SourceEdge[] = []
  const errors: string[] = []

  const node = (rawId: string, a?: Attrs | null): SourceNode => {
    const id = rawId.trim()
    let n = nodes.get(id)
    if (!n) {
      // a name that is only a ~copy part ("~50 kDa") keeps the whole name, so no box is blank
      n = { id, label: labelOf(id) || id, kind: 'box', g: null, reg: null, sub: null }
      nodes.set(id, n)
      list.push(n)
    }
    if (a) {
      for (const k of KINDS) if (a[k]) n.kind = k
      if (a.up) n.reg = 'up'
      if (a.down) n.reg = 'down'
      if (typeof a.sub === 'string') n.sub = a.sub
      if (typeof a.g === 'string') n.g = a.g
    }
    return n
  }

  text.split(/\r?\n/).forEach((raw, ln) => {
    let line = raw.trim()
    if (!line || line.startsWith('#')) return
    let a: Attrs | null = null
    const m = line.match(/\[([^\]]*)\]\s*$/)
    if (m && m.index !== undefined) {
      a = attrs(m[1])
      line = line.slice(0, m.index).trim()
    }
    const em = line.match(/^(.*?)\s+(->|-\||<-)\s+(.*)$/)
    if (em) {
      let s = em[1], t = em[3], op = em[2]
      if (!s.trim() || !t.trim()) {
        errors.push(`Line ${ln + 1}: an arrow needs a name on both sides`)
        return
      }
      if (/(^|\s)(->|-\||<-)(\s|$)/.test(t)) {
        errors.push(`Line ${ln + 1}: one arrow per line (write A -> B and B -> C on two lines)`)
        return
      }
      if (s.trim() === t.trim()) {
        errors.push(`Line ${ln + 1}: an arrow from a box to itself isn't drawn`)
        return
      }
      if (op === '<-') {
        ;[s, t] = [t, s]
        op = '->'
      }
      const A = node(s), B = node(t)
      edges.push({ s: A.id, t: B.id, type: op === '-|' ? 'inh' : 'act', loop: !!(a && a.loop) })
    } else if (/(^|\s)(->|-\||<-)(\s|$)/.test(line)) {
      errors.push(`Line ${ln + 1}: an arrow needs a name on both sides`)
    } else if (line) {
      node(line, a)
    }
  })
  return { nodes: list, edges, errors }
}
