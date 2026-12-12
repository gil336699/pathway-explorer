// The structure on the detail sheet: a protein turning slowly on a white mat, drawn live. Loaded as its own chunk
// (three.js and the engine), so the drawing opens without waiting for it. Still under reduced motion and paused
// while off screen.
//
// One engine (and one WebGL context) serves every box for the life of the page: the browser keeps only about 16
// contexts, and a disposed three.js renderer doesn't give its context back, so making one per box ran out.

import { useEffect, useRef, useState } from 'react'
import type { Pdb } from '../data/content'
import { fetchCif, load, Turntable as Engine } from '../molecule/turntable'

interface Props {
  pdb: Pdb
}

type Status = 'loading' | 'ready' | 'error' | 'nogl'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

let shared: Engine | null = null
let sharedError = ''
let shownId = ''

function engine(): Engine | null {
  if (shared || sharedError) return shared
  try {
    shared = new Engine(document.createElement('canvas'))
  } catch (err) {
    sharedError = err instanceof Error ? err.message : String(err)
  }
  return shared
}

export default function Turntable({ pdb }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  // the shared engine may still hold the last box's protein: only turn it once it holds this one
  const mine = pdb.id + ':' + pdb.uniprot
  const isMine = () => shownId === mine
  const [attempt, setAttempt] = useState(0)
  // remounted for each protein (keyed by its id), so it always starts out loading
  const [status, setStatus] = useState<Status>(() => (engine() ? 'loading' : 'nogl'))
  const [msg, setMsg] = useState(() => sharedError)
  const [playing, setPlaying] = useState(() => !reduced())
  const playingRef = useRef(playing)
  const visible = useRef(true)

  // borrow the shared canvas while mounted
  useEffect(() => {
    const e = engine()
    if (!e) return
    const box = wrap.current!
    box.prepend(e.canvas)
    const size = () => {
      const r = box.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) e.resize(r.width, r.height, Math.min(2, window.devicePixelRatio || 1))
    }
    const ro = new ResizeObserver(size)
    ro.observe(box)
    size()
    const io = new IntersectionObserver(([en]) => {
      visible.current = en.isIntersecting
      if (en.isIntersecting && playingRef.current && isMine()) e.start()
      else if (e.running) e.stop()
    })
    io.observe(box)
    // print the frame on screen, drawn at full quality and holding still
    const before = () => { if (e.running) e.stop() }
    const after = () => { if (playingRef.current && visible.current && isMine()) e.start() }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
      e.stop()
      e.canvas.remove()
    }
    // isMine reads a module variable and this component's fixed key: nothing to re-run for
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // a new protein
  useEffect(() => {
    const e = engine()
    if (!e) return
    let live = true
    const box = wrap.current
    if (e.running) e.stop()
    fetchCif(pdb.id)
      .then((text) => {
        if (!live) return
        if (shownId !== mine) {
          const l = load(text, pdb.id, pdb.uniprot)
          e.setMolecule(l)
          shownId = mine
        }
        setStatus('ready')
        box?.setAttribute('data-ready', '1')
        if (playingRef.current && visible.current) e.start()
        else e.draw('final')
      })
      .catch((err) => {
        if (!live) return
        setStatus('error')
        setMsg(err instanceof Error ? err.message : String(err))
      })
    return () => {
      live = false
      box?.removeAttribute('data-ready')
    }
  }, [pdb.id, pdb.uniprot, mine, attempt])

  const retry = () => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }

  const toggle = () => {
    const next = !playing
    setPlaying(next)
    playingRef.current = next
    if (next) shared?.start()
    else shared?.stop()
  }

  // drag to turn; the turning pauses while dragging and carries on after if it was on
  const drag = useRef<{ x: number; y: number } | null>(null)
  const down = (e: React.PointerEvent) => {
    if (status !== 'ready') return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY }
    shared?.stop()
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    shared?.drag(e.clientX - d.x, e.clientY - d.y)
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const up = () => {
    if (!drag.current) return
    drag.current = null
    if (playingRef.current && visible.current) shared?.start()
    else shared?.draw('final')
  }
  const key = (e: React.KeyboardEvent) => {
    const step = 18
    const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const v = m[e.key]
    if (!v || status !== 'ready') return
    e.preventDefault()
    shared?.drag(v[0], v[1])
    if (!shared?.running) shared?.draw('final')
  }

  return (
    <div className="turntable">
      <div
        className="mat"
        ref={wrap}
        tabIndex={status === 'ready' ? 0 : -1}
        role="img"
        aria-label={`${pdb.gene} structure, PDB ${pdb.id}, ${pdb.chains}. Drag or use the arrow keys to turn it.`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        {status === 'loading' && <span className="mat-msg">Loading {pdb.id} from the RCSB PDB…</span>}
        {status === 'error' && <span className="mat-msg">Couldn’t load {pdb.id}. {msg}</span>}
        {status === 'nogl' && <span className="mat-msg">This browser can’t draw the molecule live. See it at rcsb.org.</span>}
      </div>
      <div className="mat-ctl">
        {status === 'error' ? (
          <button type="button" className="btn" onClick={retry} data-tip={`Ask the RCSB PDB for ${pdb.id} again`}>Try again</button>
        ) : (
          <button type="button" className="btn" onClick={toggle} disabled={status !== 'ready'} data-tip={playing ? 'Stop the turning' : 'Turn the molecule slowly'}>
            {playing ? 'Pause' : 'Turn'}
          </button>
        )}
        <span className="hint">Drag to turn it by hand</span>
      </div>
    </div>
  )
}
