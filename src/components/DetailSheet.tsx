// The detail sheet beside the drawing (board A): what the chosen box is, where it sits in the flow, its structure
// turning live, and the lab's papers about it, newest first.

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { LNode, Model, Trace } from '../graph/layout'
import { boxContent, doiUrl, paperUrl, papersFor, pubmedUrl, rcsbUrl, structureKey, structuresOf, type Pdb } from '../data/content'
import { flowFacts, regArrow } from '../view/facts'
import ErrorBoundary from './ErrorBoundary'

// its own chunk (three.js and the engine). If the chunk fails to load (a dropped connection, or a tab left open
// across a deploy, so its old file name is gone), only a reload helps: Chrome remembers a failed import and fails
// it again, and after a deploy the file isn't there to fetch. The address keeps the chosen box.
const Turntable = lazy(() => import('./Turntable'))

interface Props {
  model: Model | null
  node: LNode | null
  trace: Trace | null
  onJump(id: string): void
  onClose(): void
  /** a phone's bottom sheet: the head is a button that opens and closes it */
  phone: boolean
  /** a touch screen: the empty sheet says tap rather than hover and click */
  touch: boolean
  /** inside the lab's page, where one finger scrolls the page and two move the drawing */
  embedded?: boolean
  open: boolean
  onToggle(): void
  /** the publication a search found this box by (its PMID or id): shown and marked in the list */
  found?: string | null
}

const STARTS = ['α-Syn aggregation', 'PARP-1', 'MIF', 'Cell death']

/** boxes as links, comma after each but the last, kept on the item's line; a copy says which it is ("α-Syn p-Y39") */
function Links({ items, red, onJump }: { items: LNode[]; red?: boolean; onJump(id: string): void }) {
  return (
    <>
      {items.map((e, i) => (
        <span key={e.id}>
          <span className="it">
            <button type="button" className={'btn link' + (red ? ' red' : '')} onClick={() => onJump(e.id)}>
              {red ? '' : regArrow(e)}{e.label}{e.sub ? ' ' + e.sub : ''}
            </button>
            {i < items.length - 1 && ','}
          </span>
          {i < items.length - 1 && ' '}
        </span>
      ))}
    </>
  )
}

/**
 * The box's structure turning live. A box that names several proteins (TNF-α, IL-1α, C1q) has a switch above the
 * mat, one structure at a time: the page keeps a single WebGL viewer, and three at once would crowd a phone.
 */
function Structures({ list, hold }: { list: Pdb[]; hold: boolean }) {
  const [at, setAt] = useState(0)
  // a closed phone sheet shows only its head: the structure waits until the sheet first opens, so walking through
  // boxes doesn't download and draw what no one sees
  const [woke, setWoke] = useState(!hold)
  if (!hold && !woke) setWoke(true)
  const p = list[Math.min(at, list.length - 1)]
  return (
    <div className="sec">
      <div className="sec-head">
        <h3>{list.length > 1 ? `Structures · ${list.length}` : 'Structure'}</h3>
        <span className="num">
          <a href={rcsbUrl(p.id)} target="_blank" rel="noreferrer" data-tip={`Open ${p.id} at rcsb.org`}>RCSB {p.id}</a>
          {' · '}{p.method}{p.resolution ? ` ${p.resolution} Å` : ''}
        </span>
      </div>
      {list.length > 1 && (
        <div className="mol-pick seg" role="group" aria-label="Structure shown">
          {list.map((q, i) => (
            <button key={structureKey(q)} type="button" className="btn" aria-pressed={i === at} onClick={() => setAt(i)} data-tip={`${q.label ?? q.gene}: ${q.chains}, RCSB ${q.id}`}>
              {q.label ?? q.gene}
            </button>
          ))}
        </div>
      )}
      <ErrorBoundary
        key={structureKey(p)}
        fallback={() => (
          <div className="turntable">
            <div className="mat"><span className="mat-msg">Couldn’t start the molecule viewer. Check the connection, then reload.</span></div>
            <div className="mat-ctl"><button type="button" className="btn" onClick={() => location.reload()} data-tip="Reload the page; the chosen box stays chosen">Reload</button></div>
          </div>
        )}
      >
        {woke ? (
          <Suspense fallback={<div className="turntable"><div className="mat"><span className="mat-msg">Loading the drawing engine…</span></div></div>}>
            <Turntable key={structureKey(p)} pdb={p} />
          </Suspense>
        ) : (
          <div className="turntable"><div className="mat" /></div>
        )}
      </ErrorBoundary>
      <p className="mol-cap">{p.chains.replace(/^./, (x) => x.toUpperCase())}. Protein only: no ligands{p.uniprot.includes(',') ? '' : ', partners'} or water.</p>
    </div>
  )
}

export default function DetailSheet({ model, node, trace, onJump, onClose, phone, touch, embedded, open, onToggle, found }: Props) {
  // the publication a search found: brought into view once the sheet shows it
  const foundEl = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (found && (!phone || open)) foundEl.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }, [found, node, phone, open])
  if (!model || !node || !trace) {
    const starts = STARTS.map((l) => model?.core.find((n) => n.label === l)).filter((n): n is LNode => !!n)
    return (
      <section className="sheet empty" aria-label="Detail sheet">
        <h2 className="sheet-title">Choose a box</h2>
        {touch ? (
          <ol className="qsteps" aria-label="Quick start">
            <li><b>Tap</b> a box, or find one above, to trace its path: the rest fades</li>
            <li><b>Read</b> here what it does, the lab’s publications and its structure</li>
            <li><b>Pinch</b> to zoom, {embedded ? 'tap Explore to move with one finger' : 'drag to move'}</li>
          </ol>
        ) : (
          <ol className="qsteps" aria-label="Quick start">
            <li><b>Hover</b> a box for a note</li>
            <li><b>Click</b> it, or find one above, to trace its path: the rest fades</li>
            <li><b>Read</b> here what it does, the lab’s publications and its structure</li>
          </ol>
        )}
        {starts.length > 0 && (
          <div className="starts">
            <span className="k">Start with</span>
            {starts.map((n) => (
              <button key={n.id} type="button" className="btn link" onClick={() => onJump(n.id)}>
                {regArrow(n)}{n.label}
              </button>
            ))}
          </div>
        )}
      </section>
    )
  }
  const c = boxContent(node)
  const papers = papersFor(node)
  const f = flowFacts(model, node, trace)
  const name = regArrow(node) + node.label + (node.sub ? ' ' + node.sub : '')
  const headId = 'det-title'
  return (
    // on a phone the heading sits in the body, which a closed sheet takes out of reach: the region names itself
    <section className={'sheet' + (phone ? ' phone' : '') + (phone && open ? ' open' : '')} aria-labelledby={phone ? undefined : headId} aria-label={phone ? name : undefined}>
      <div className="sheet-head">
        {phone ? (
          <button type="button" className="sheet-grab" aria-expanded={open} aria-controls="sheet-body" onClick={onToggle}>
            <span className="grab-name">{name}</span>
            <span className="grab-act">{open ? 'Less' : 'More'}</span>
          </button>
        ) : (
          <h2 id={headId} className="sheet-title">{name}</h2>
        )}
        <button type="button" className="btn x" onClick={onClose} aria-label="Close the detail sheet and clear the path" data-tip="Clear the path" data-key="Esc">
          ×
        </button>
      </div>
      {/* a closed phone sheet shows only its head: the rest is out of reach of Tab too */}
      <div className="sheet-body" id="sheet-body" inert={phone && !open}>
        {/* on a phone the head (the open and close button) already shows the name: the heading is for screen readers */}
        {phone && <h2 id={headId} className="sheet-title sr-only">{name}</h2>}
        {c?.fullName && <p className="full">{c.fullName}</p>}
        {c ? <p className="desc">{c.description}</p> : <p className="desc muted">The notes for this box are still being written.</p>}
        <dl className="facts">
          {node.kind === 'drug' ? (
            <div>
              <dt>Acts on</dt>
              <dd>
                <button type="button" className="btn link" onClick={() => onJump(f.target.id)}>{regArrow(f.target)}{f.target.label}{f.target.sub ? ' ' + f.target.sub : ''}</button>
              </dd>
            </div>
          ) : (
            <>
              {f.from.length > 0 && (
                <div>
                  <dt>Comes from</dt>
                  <dd>
                    <Links items={f.from} onJump={onJump} />
                  </dd>
                </div>
              )}
              {f.next.length > 0 && (
                <div>
                  <dt>Leads to</dt>
                  <dd>
                    <Links items={f.next} onJump={onJump} />
                  </dd>
                </div>
              )}
              {f.loops.length > 0 && (
                <div>
                  <dt>Loops back to</dt>
                  <dd>
                    <Links items={f.loops} onJump={onJump} />
                  </dd>
                </div>
              )}
              {f.blockers.length > 0 && (
                <div>
                  <dt>Treated by</dt>
                  <dd>
                    <Links items={f.blockers} onJump={onJump} red />
                  </dd>
                </div>
              )}
            </>
          )}
        </dl>
        {structuresOf(c).length > 0 && <Structures key={node.id} list={structuresOf(c)} hold={phone && !open} />}
        <div className="sec papers">
          <div className="sec-head">
            <h3>Lab publications{papers.length ? ` · ${papers.length}` : ''}</h3>
            {papers.length > 1 && <span className="num">newest first</span>}
          </div>
          {papers.length ? (
            <ol className="pubs">
              {papers.map((p) => (
                <li key={p.id} className={p.id === found ? 'found' : undefined} ref={p.id === found ? foundEl : undefined}>
                  <span className="y num">
                    {p.year}
                    {p.preprint && <span className="pre">Preprint</span>}
                    {p.id === found && <span className="pre found-tag">Found</span>}
                  </span>
                  <span className="pt">
                    <a href={paperUrl(p)} target="_blank" rel="noreferrer" className="ti">{p.title}</a>
                    <span className="au">
                      {p.authors} · <i>{p.journal}</i>{p.preprint && ' · not yet peer reviewed'}
                    </span>
                    <span className="links">
                      {p.pmid && <a href={pubmedUrl(p.pmid)} target="_blank" rel="noreferrer">PubMed {p.pmid}</a>}
                      {p.doi && <a href={doiUrl(p.doi)} target="_blank" rel="noreferrer">DOI<span className="print-only"> {p.doi}</span></a>}
                      {p.labPost && <a href={p.labPost} target="_blank" rel="noreferrer">Lab post<span className="print-only"> {p.labPost.replace(/^https?:\/\/(www\.)?/, '')}</span></a>}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">No lab publication is listed for this box yet.</p>
          )}
        </div>
      </div>
    </section>
  )
}
