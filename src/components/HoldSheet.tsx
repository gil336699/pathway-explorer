// "Hold it back", an experiment (opened from the help, never inside the lab's page): the drawing's arrows run from
// α-Syn aggregation to Cell death by themselves, and the reader's fingers are the treatments. A held one closes its
// step; let go, and it runs on. Its own chunk, loaded when it is opened.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Graph } from '../graph/parse'
import { END, Tide } from '../lib/tide'
import type { DrawingView } from '../view/drawingView'

interface Props {
  graph: Graph
  view: DrawingView
  phone: boolean
  touch: boolean
  onClose(): void
}

/** the time it takes from one step to the next: a pace to follow by eye, not a time in the disease */
const PACE = 420

// letters to hold on a keyboard. The nine treatments nearest Cell death sit on one row of keys, since many keyboards
// report only a few keys at a time when they are spread over several rows
const KEYS: Record<string, string> = {
  'Pathologic α-Syn immunotherapy': 'Q', 'Lag3 inhibitors': 'W', 'Inhibitors of microglia activation': 'E',
  'GLP-1 receptor agonists': 'R', 'NOD2 inhibitors': 'T', 'RIPK2 inhibitors': 'Y',
  'Asic1 inhibitor': 'A', 'cGAS inhibitors': 'S', 'NLRP3 inhibitors': 'D', 'mTORC1 inhibitors': 'F', Irisin: 'G',
  'c-Abl inhibitors': 'H', 'PARP inhibitors': 'J', 'MIF nuclease inhibitors': 'K', 'PARIS inhibitors': 'L',
}

const list = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1])

export default function HoldSheet({ graph, view, phone, touch, onClose }: Props) {
  const tide = useMemo(() => new Tide(graph), [graph])
  const names = useMemo(() => tide.treatments.map((t) => t.name), [tide])
  // what holds each treatment: a finger ("p3"), a key ("KeyA"), or Enter ("stay:…"), so two on one count once
  const grips = useRef(new Map<string, string>())
  const [held, setHeld] = useState<string[]>([])
  /** each arrow into Cell death: nothing there yet, running, or closed after it ran */
  const [ends, setEnds] = useState<('wait' | 'open' | 'closed')[]>(() => tide.ends().arrows.map(() => 'wait'))
  const [reached, setReached] = useState(false)
  /** the arrows have stopped changing with what is held now */
  const [settled, setSettled] = useState(false)
  /** what the last hold did: the whole set held and the arrows it closed, or 'short' if it was let go too soon to tell */
  const [last, setLast] = useState<{ names: string[]; closed: number } | 'short' | null>(null)
  const best = useRef<{ names: string[]; closed: number } | null>(null)
  const heldRef = useRef<string[]>([])
  const everDead = useRef(false)
  const root = useRef<HTMLElement>(null)
  const head = useRef<HTMLHeadingElement>(null)

  const show = useCallback(() => {
    view.applyLive()
    const e = tide.ends()
    setEnds((was) => e.arrows.map((a, i) => (tide.runs(a) ? 'open' : was[i] === 'wait' ? 'wait' : 'closed')))
    if (e.open && !everDead.current) {
      everDead.current = true
      setReached(true)
    }
  }, [tide, view])

  const grip = useCallback((key: string, name: string | null) => {
    if (name ? grips.current.get(key) === name : !grips.current.has(key)) return
    if (name) grips.current.set(key, name)
    else grips.current.delete(key)
    const now = names.filter((n) => [...grips.current.values()].includes(n))
    if (!heldRef.current.length) best.current = null
    if (!now.length && heldRef.current.length && everDead.current) setLast(best.current ?? 'short')
    setSettled(false)
    tide.hold(now)
    heldRef.current = now
    setHeld(now)
    show()
  }, [names, tide, show])
  const toggle = useCallback((name: string) => {
    const k = 'stay:' + name
    grip(k, grips.current.has(k) ? null : name)
  }, [grip])

  // the drawing runs while this is open, and is put back as it was after
  useLayoutEffect(() => {
    const row = new Map(tide.treatments.flatMap((t) => t.rows.map((r) => [r, t.name] as const)))
    const arrow = new Map(tide.arrows.map((a) => [a.s + '\u0000' + a.t, a]))
    const at = (s: string, t: string) => arrow.get(s + '\u0000' + t)
    view.setLive({
      // cells that have died don't come back when an arrow closes
      on: (id) => tide.on.has(id) || (id === END && everDead.current),
      runs: (s, t) => { const a = at(s, t); return !!a && tide.runs(a) },
      shut: (s, t) => { const a = at(s, t); return !!a && tide.shut(a) },
      canHold: (r) => row.has(r),
      isHeld: (r) => heldRef.current.includes(row.get(r) ?? ''),
      onPress: (r, p) => grip('p' + p, r ? row.get(r) ?? null : null),
      onToggle: (r) => toggle(row.get(r)!),
    })
    return () => view.setLive(null)
  }, [tide, view, grip, toggle])

  // a phone's drawing sits above this sheet, whatever its height
  useLayoutEffect(() => {
    let was = -1
    const fit = () => {
      // over the drawing on an upright phone; beside it everywhere else, a sideways phone too
      const over = phone && getComputedStyle(root.current!.parentElement!).position === 'absolute'
      const px = over ? root.current!.offsetHeight : 0
      // only when what it covers changes, so a reader's own zoom stays
      if (px === was) return
      was = px
      view.fitAbove(px)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(root.current!)
    return () => ro.disconnect()
  }, [view, phone])

  useEffect(() => {
    const t = window.setInterval(() => {
      if (tide.step()) {
        show()
        return
      }
      setSettled(true)
      // fingers come up one after another: what counts is the whole set, once its effect is all there
      const now = heldRef.current
      if (now.length && everDead.current && now.length >= (best.current?.names.length ?? 0)) {
        const e = tide.ends()
        best.current = { names: now, closed: e.arrows.length - e.open }
      }
    }, PACE)
    return () => window.clearInterval(t)
  }, [tide, show])

  // letters: held while they are down. Only what was held by a key or a finger is let go when the window loses them
  useEffect(() => {
    const byKey = new Map(names.map((n) => [KEYS[n]?.toLowerCase(), n]))
    const drop = (keys = false) => {
      for (const k of [...grips.current.keys()]) if (!k.startsWith('stay:') && !(keys && /^p\d/.test(k))) grip(k, null)
    }
    const away = () => drop()
    const down = (e: KeyboardEvent) => {
      // a Mac doesn't say that a letter came up while Command is down, so Command lets go of the letters
      if (e.key === 'Meta') drop(true)
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, dialog')) return
      const n = byKey.get(e.key.toLowerCase())
      if (!n) return
      // F also fits the drawing: here it is a treatment
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) grip(e.code, n)
    }
    const up = (e: KeyboardEvent) => grip(e.code, null)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', away)
    document.addEventListener('visibilitychange', away)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', away)
      document.removeEventListener('visibilitychange', away)
    }
  }, [names, grip])

  useEffect(() => head.current?.focus({ preventScroll: true }), [])

  const n = ends.filter((x) => x === 'open').length, all = ends.length
  const say = () => {
    if (held.length && reached && n === 0) return <>No arrow reaches Cell death while you hold {held.length === 1 ? 'this' : `these ${held.length}`}. Neurons already lost stay lost.</>
    if (held.includes('NLRP3 inhibitors')) return <>NLRP3 is held, so the arrow from mitochondrial dysfunction closes too: the inflammasome at its end is built from NLRP3.</>
    if (held.length) return <>Held: {list(held)}.{reached && settled && n === all && ' In this drawing, other arrows lead round it.'}</>
    if (last === 'short') return <>Keep holding: the arrows take a moment to fade.</>
    if (last) return <>Last held: {list(last.names)}. {last.closed === all ? `All ${all}` : last.closed || 'None'}{last.closed === all ? '' : ` of the ${all}`} arrows into Cell death closed.</>
    return <>In this drawing, α-Syn has already aggregated, and the arrows run on by themselves. <b>Press and hold</b> a treatment to close its step. Let go, and it opens again.</>
  }
  return (
    <section ref={root} className={'sheet hold' + (phone ? ' phone' : '')} aria-labelledby="hold-title">
      <div className="sheet-head">
        <h2 id="hold-title" className="sheet-title" tabIndex={-1} ref={head}>Hold it back</h2>
        <button type="button" className="btn" onClick={onClose} data-tip="Back to the drawing as it was" data-key="Esc">Done</button>
      </div>
      <p className="hold-say">{say()}</p>
      <div className="hold-count">
        <svg viewBox={`0 0 ${all * 22} 14`} width={all * 22} height="14" aria-hidden="true">
          {ends.map((x, i) => (
            <g key={i} className={x} transform={`translate(${i * 22} 0)`}>
              <path d={x === 'closed' ? 'M1 7H10' : 'M1 7H13'} />
              {x === 'closed' ? <rect x="10" y="1.5" width="2" height="11" /> : <polygon points="18,7 11,4 11,10" />}
            </g>
          ))}
        </svg>
        <span aria-live="polite">{reached ? <><b>{n} of {all}</b> arrows reach Cell death</> : 'On its way to Cell death'}</span>
      </div>
      <p className="hold-note first">This counts the arrows in one drawing, not what happens in a person.</p>
      <div className="pads" role="group" aria-label="Treatments to hold">
        {names.map((name) => (
          <button
            key={name}
            type="button"
            className="pad"
            aria-pressed={held.includes(name)}
            aria-keyshortcuts={KEYS[name]}
            onPointerDown={(e) => {
              if (e.pointerType === 'mouse' && e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              grip('p' + e.pointerId, name)
            }}
            onPointerUp={(e) => grip('p' + e.pointerId, null)}
            onPointerCancel={(e) => grip('p' + e.pointerId, null)}
            onLostPointerCapture={(e) => grip('p' + e.pointerId, null)}
            onContextMenu={(e) => e.preventDefault()}
            // Enter, Space or a screen reader's press has no finger to keep down: it stays held until pressed again
            onKeyDown={(e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault() }}
            onClick={(e) => { if (e.detail === 0) toggle(name) }}
          >
            {/* α-Syn stays in one piece */}
            <span>{name.split(/(α-Syn)/).map((w, i) => (i % 2 ? <span key={i} className="one">{w}</span> : w))}</span>
            {!touch && <kbd>{KEYS[name]}</kbd>}
          </button>
        ))}
      </div>
      <p className="hold-note">
        It treats every treatment as a perfect block, which none is. Fewer arrows don’t mean a better treatment, and closing none doesn’t mean a useless one. Most are experimental, and several have missed their goals in trials.
      </p>
      {!touch && <p className="hold-note">Hold several letters at once to close several steps. With Tab, Enter keeps one held until you press Enter again.</p>}
    </section>
  )
}
