// The detail sheet beside the drawing (board A): what the chosen box is, where it sits in the flow, its structure
// turning live, and the lab's papers about it, newest first.

import { lazy, Suspense } from 'react'
import type { LNode, Model, Trace } from '../graph/layout'
import { boxContent, doiUrl, kindOf, paperUrl, papersFor, pubmedUrl, rcsbUrl } from '../data/content'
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
  open: boolean
  onToggle(): void
}

const STARTS = ['α-Syn aggregation', 'PARP-1', 'MIF', 'Cell death']

export default function DetailSheet({ model, node, trace, onJump, onClose, phone, open, onToggle }: Props) {
  if (!model || !node || !trace) {
    const starts = STARTS.map((l) => model?.core.find((n) => n.label === l)).filter((n): n is LNode => !!n)
    return (
      <section className="sheet empty" aria-label="Detail sheet">
        <div className="sheet-head">
          <span className="sheetno">Detail</span>
        </div>
        <h2 className="sheet-title">Choose a box</h2>
        <p className="desc">Click a box in the drawing, or find one above. Its path stays in ink and the rest fades. Here you’ll see what it does, the lab’s papers about it and its structure.</p>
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
  const kind = kindOf(node)
  const name = regArrow(node) + node.label + (node.sub ? ' ' + node.sub : '')
  const headId = 'det-title'
  return (
    <section className={'sheet' + (phone ? ' phone' : '') + (phone && open ? ' open' : '')} aria-labelledby={headId}>
      <div className="sheet-head">
        {phone ? (
          <button type="button" className="sheet-grab" aria-expanded={open} aria-controls="sheet-body" onClick={onToggle}>
            <span className="sheetno">Detail · {kind}</span>
            <span className="grab-name">{name}</span>
            <span className="grab-act">{open ? 'Less' : 'More'}</span>
          </button>
        ) : (
          <span className="sheetno">Detail 1 · {kind}</span>
        )}
        <button type="button" className="btn x" onClick={onClose} aria-label="Close the detail sheet and clear the path" data-tip="Clear the path" data-key="Esc">
          ×
        </button>
      </div>
      <div className="sheet-body" id="sheet-body">
        <h2 id={headId} className="sheet-title">{name}</h2>
        {c?.fullName && <p className="full">{c.fullName}</p>}
        {c ? <p className="desc">{c.description}</p> : <p className="desc muted">The notes for this box are still being written.</p>}
        <dl className="facts">
          {node.kind === 'drug' ? (
            <div>
              <dt>Acts on</dt>
              <dd>
                <button type="button" className="btn link" onClick={() => onJump(f.target.id)}>{regArrow(f.target)}{f.target.label}</button>
              </dd>
            </div>
          ) : (
            <>
              <div>
                <dt>Path</dt>
                <dd>
                  {f.up} {f.up === 1 ? 'box leads' : 'boxes lead'} to it, {f.down} {f.down === 1 ? 'follows' : 'follow'}
                </dd>
              </div>
              {f.from.length > 0 && (
                <div>
                  <dt>Comes from</dt>
                  <dd>
                    {f.from.map((e, i) => (
                      <span key={e.id}>
                        {i > 0 && ', '}
                        <button type="button" className="btn link" onClick={() => onJump(e.id)}>{regArrow(e)}{e.label}</button>
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {f.next.length > 0 && (
                <div>
                  <dt>Leads to</dt>
                  <dd>
                    {f.next.map((e, i) => (
                      <span key={e.id}>
                        {i > 0 && ', '}
                        <button type="button" className="btn link" onClick={() => onJump(e.id)}>{regArrow(e)}{e.label}</button>
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {f.loops.length > 0 && (
                <div>
                  <dt>Loops back to</dt>
                  <dd>
                    {f.loops.map((d, i) => (
                      <span key={d.id}>
                        {i > 0 && ', '}
                        <button type="button" className="btn link" onClick={() => onJump(d.id)}>{regArrow(d)}{d.label}</button>
                      </span>
                    ))}
                  </dd>
                </div>
              )}
              {f.blockers.length > 0 && (
                <div>
                  <dt>Treated by</dt>
                  <dd>
                    {f.blockers.map((d, i) => (
                      <span key={d.id}>
                        {i > 0 && ', '}
                        <button type="button" className="btn link red" onClick={() => onJump(d.id)}>{d.label}</button>
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </>
          )}
        </dl>
        {c?.pdb && (
          <div className="sec">
            <div className="sec-head">
              <h3>Structure</h3>
              <span className="num">
                <a href={rcsbUrl(c.pdb.id)} target="_blank" rel="noreferrer" data-tip={`Open ${c.pdb.id} at rcsb.org`}>RCSB {c.pdb.id}</a>
                {' · '}{c.pdb.method}{c.pdb.resolution ? ` ${c.pdb.resolution} Å` : ''}
              </span>
            </div>
            <ErrorBoundary
              key={c.pdb.id}
              fallback={() => (
                <div className="turntable">
                  <div className="mat"><span className="mat-msg">Couldn’t start the molecule viewer. Check the connection, then reload.</span></div>
                  <div className="mat-ctl"><button type="button" className="btn" onClick={() => location.reload()} data-tip="Reload the page; the chosen box stays chosen">Reload</button></div>
                </div>
              )}
            >
              <Suspense fallback={<div className="turntable"><div className="mat"><span className="mat-msg">Loading the drawing engine…</span></div></div>}>
                <Turntable key={c.pdb.id} pdb={c.pdb} />
              </Suspense>
            </ErrorBoundary>
            <p className="mol-cap">{c.pdb.chains.replace(/^./, (x) => x.toUpperCase())}. Protein only: no ligands, partners or water.</p>
          </div>
        )}
        <div className="sec">
          <div className="sec-head">
            <h3>Lab papers{papers.length ? ` · ${papers.length}` : ''}</h3>
            {papers.length > 1 && <span className="num">newest first</span>}
          </div>
          {papers.length ? (
            <ol className="pubs">
              {papers.map((p) => (
                <li key={p.id}>
                  <span className="y num">{p.year}</span>
                  <span className="pt">
                    <a href={paperUrl(p)} target="_blank" rel="noreferrer" className="ti">{p.title}</a>
                    <span className="au">
                      {p.authors} · <i>{p.journal}</i>{p.preprint && ' preprint, not yet peer reviewed'}
                    </span>
                    <span className="links">
                      {p.pmid && <a href={pubmedUrl(p.pmid)} target="_blank" rel="noreferrer">PubMed {p.pmid}</a>}
                      {p.doi && <a href={doiUrl(p.doi)} target="_blank" rel="noreferrer">DOI<span className="print-only"> {p.doi}</span></a>}
                      {p.labPost && <a href={p.labPost} target="_blank" rel="noreferrer">Lab post</a>}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">No lab paper is listed for this box yet.</p>
          )}
        </div>
      </div>
    </section>
  )
}
