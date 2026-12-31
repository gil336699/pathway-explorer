// "Find a box or publication": a combobox over the boxes, by name, full name, or a lab paper (PMID, DOI, title or author).

import { forwardRef, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { CONTENT } from '../data/content'
import { search, type Findable } from '../lib/search'

interface Props {
  items: Findable[]
  /** a box, and the paper it was found by, if it was */
  onPick(id: string, paper?: string): void
}

export interface SearchHandle { focus(): void }

const Search = forwardRef<SearchHandle, Props>(function Search({ items, onPick }, ref) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [act, setAct] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }))
  const all = useMemo(() => search(q, items, CONTENT), [q, items])
  const SHOW = 12
  const hits = all.slice(0, SHOW)
  const more = all.length - hits.length
  const pick = (i: number) => {
    const h = hits[i]
    if (!h) return
    onPick(h.id, h.paper)
    setOpen(false)
    setQ('')
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setAct((a) => Math.max(0, Math.min(hits.length - 1, a + 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAct((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(act)
    } else if (e.key === 'Escape') {
      if (q || open) {
        e.stopPropagation()
        setQ('')
        setOpen(false)
      } else {
        // the box is empty: Esc leaves it, and the traced path stays (a further Esc clears that)
        e.stopPropagation()
        input.current?.blur()
      }
    }
  }
  const showList = open && q.trim().length > 0
  return (
    <div className="search">
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Find a box or publication"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && hits[act] ? `${listId}-${act}` : undefined}
        aria-autocomplete="list"
        placeholder="Find a box or publication"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setAct(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={key}
      />
      {showList && (
        <ul className="hits" id={listId} role="listbox" aria-label="Matching boxes">
          {hits.length ? (
            hits.map((h, i) => (
              <li
                key={h.key ?? h.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === act}
                className={i === act ? 'act' : ''}
                // keep focus in the box on press; choose on click, once the finger is up, so on a phone the tap's
                // click can't land on the toolbar button that was under the list
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(i)}
                // only a pointer that moves picks a row: one resting where the list opens would take Enter's first match
                onPointerMove={(e) => { if (e.movementX || e.movementY) setAct(i) }}
              >
                <span className="hl">{h.label}</span>
                {h.sub && <span className="hs"> {h.sub}</span>}
                {h.where && <span className="hw"> {h.where}</span>}
                {h.why && <span className="hy">{h.why}</span>}
              </li>
            )).concat(
              more > 0
                ? [
                    <li key="more" className="none" role="option" aria-selected={false} aria-disabled="true">
                      {more} more: add a word of a name or title to narrow the list
                    </li>,
                  ]
                : [],
            )
          ) : (
            <li className="none" role="option" aria-selected={false} aria-disabled="true">
              No box matches “{q.trim()}”
            </li>
          )}
        </ul>
      )}
    </div>
  )
})

export default Search
