// "Find a protein or step": a combobox over the boxes, by name, full name, or a lab paper (PMID or author).

import { forwardRef, useId, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { CONTENT } from '../data/content'
import { search, type Findable } from '../lib/search'

interface Props {
  items: Findable[]
  onPick(id: string): void
}

export interface SearchHandle { focus(): void }

const Search = forwardRef<SearchHandle, Props>(function Search({ items, onPick }, ref) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [act, setAct] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }))
  const hits = useMemo(() => search(q, items, CONTENT), [q, items])
  const pick = (i: number) => {
    const h = hits[i]
    if (!h) return
    onPick(h.id)
    setOpen(false)
    setQ('')
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setAct((a) => Math.min(hits.length - 1, a + 1))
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
      } else input.current?.blur()
    }
  }
  const showList = open && q.trim().length > 0
  return (
    <div className="search">
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Find a protein or step"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && hits[act] ? `${listId}-${act}` : undefined}
        aria-autocomplete="list"
        placeholder="Find a protein or step"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setAct(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={key}
        data-tip="Find a box by name, full name, or a lab paper’s PMID or author"
        data-key="/"
      />
      {showList && (
        <ul className="hits" id={listId} role="listbox" aria-label="Matching boxes">
          {hits.length ? (
            hits.map((h, i) => (
              <li
                key={h.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === act}
                className={i === act ? 'act' : ''}
                onPointerDown={(e) => {
                  e.preventDefault()
                  pick(i)
                }}
                onPointerEnter={() => setAct(i)}
              >
                <span className="hl">{h.label}</span>
                {h.sub && <span className="hs"> {h.sub}</span>}
                {h.where && <span className="hw"> {h.where}</span>}
                {h.why && <span className="hy">{h.why}</span>}
              </li>
            ))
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
