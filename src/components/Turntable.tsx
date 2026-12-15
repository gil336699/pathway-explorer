// The structure on the detail sheet: a protein turning slowly on a white mat, drawn live in Molecule Studio's
// Molecule of the Month style, as atoms or as a smooth surface, with a colour key when it has more than one colour.
// Loaded as its own chunk (three.js and the engine), so the drawing opens without waiting for it. Still under
// reduced motion and paused while off screen.
//
// One engine (and one WebGL context) serves every box for the life of the page: the browser keeps only about 16
// contexts, and a disposed three.js renderer doesn't give its context back, so making one per box ran out.

import { useEffect, useRef, useState } from 'react'
import { rcsbUrl, structureKey, type Pdb } from '../data/content'
import type { LegendRow } from '../molecule/legend'
import { CALLED_OFF, fetchCif, isParsed, loadEntry, Turntable as Engine, type Look } from '../molecule/turntable'

interface Props {
  pdb: Pdb
}

type Status = 'loading' | 'ready' | 'error' | 'nogl' | 'lost'

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// atoms or a smooth surface, kept from box to box and from visit to visit
const LOOK_KEY = 'pathway-explorer:look'

function storedLook(): Look {
  try {
    return localStorage.getItem(LOOK_KEY) === 'surface' ? 'surface' : 'atoms'
  } catch {
    return 'atoms'
  }
}

function storeLook(v: Look) {
  try {
    localStorage.setItem(LOOK_KEY, v)
  } catch {
    // storage blocked (a partitioned iframe, private mode): the choice lasts for this visit
  }
}

// the reader's choice for this visit; a box whose surface fails is drawn as atoms, but the next box tries again
let chosen: Look | null = null
const wantedLook = (): Look => (chosen ??= storedLook())

/** a legend row's name with its chain list kept on one line ("chains A, B"); a long list is counted instead */
function legendLabel(r: LegendRow): string {
  const m = /^(.*), (chains? )(.+)$/.exec(r.name)
  if (!m) return r.name
  const [, base, word, list] = m
  if (list.split(', ').length > 4 && r.short) return r.short
  // no-break spaces, and word joiners around a run's dash ("A–C"), so the list stays on one line
  return `${base}, ${(word + list).replace(/ /g, '\u00a0').replace(/–/g, '\u2060–\u2060')}`
}

let shared: Engine | null = null
let sharedError = ''
let shownId = ''
/** the browser took the drawing surface back (too many on the page, or memory pressure on a phone) */
let lost = false
const onLost = new Set<(lost: boolean) => void>()

function engine(): Engine | null {
  if (shared || sharedError) return shared
  try {
    const canvas = document.createElement('canvas')
    shared = new Engine(canvas)
    shared.look = storedLook()
    // asking for it back (preventDefault) lets the browser restore it; three.js then rebuilds what it holds
    canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault()
      lost = true
      onLost.forEach((f) => f(true))
    })
    canvas.addEventListener('webglcontextrestored', () => {
      lost = false
      onLost.forEach((f) => f(false))
    })
  } catch (err) {
    sharedError = err instanceof Error ? err.message : String(err)
  }
  return shared
}

/** a surface lost for good: a fresh engine on a fresh canvas, which draws the box's protein again */
function freshEngine() {
  try {
    shared?.dispose()
  } catch {
    // a lost context may refuse to clean up; the new canvas doesn't need it to
  }
  shared = null
  shownId = ''
  lost = false
}

export default function Turntable({ pdb }: Props) {
  const wrap = useRef<HTMLDivElement>(null)
  // the shared engine may still hold the last box's protein: only turn it once it holds this one
  const mine = structureKey(pdb)
  const isMine = () => shownId === mine
  const [attempt, setAttempt] = useState(0)
  // a new engine (after a lost surface) is borrowed afresh
  const [gen, setGen] = useState(0)
  // remounted for each structure (keyed by structureKey), so it always starts out loading
  const [status, setStatus] = useState<Status>(() => (engine() ? 'loading' : 'nogl'))
  const [msg, setMsg] = useState(() => sharedError)
  const [playing, setPlaying] = useState(() => !reduced())
  const playingRef = useRef(playing)
  const visible = useRef(true)
  const [look, setLook] = useState<Look>(() => wantedLook())
  const [building, setBuilding] = useState(false)
  const [surfaceMsg, setSurfaceMsg] = useState('')
  const [legend, setLegend] = useState<LegendRow[]>([])
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  /** draws this box's protein in a look; a surface not yet built is built while the atoms stay on screen */
  const show = (e: Engine, next: Look) => {
    setLook(next)
    setSurfaceMsg('')
    setBuilding(next === 'surface' && !e.hasSurface())
    e.setLook(next).then(
      () => {
        if (alive.current) setBuilding(false)
      },
      (err: unknown) => {
        if (!alive.current) return
        // atoms for this box; the choice stays, so the next box tries again
        e.look = 'atoms'
        setLook('atoms')
        setBuilding(false)
        setSurfaceMsg(`Couldn’t build the smooth surface, so it is drawn as atoms. ${err instanceof Error ? err.message : String(err)}`)
      },
    )
  }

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
    // the surface going and coming back
    const lose = (gone: boolean) => {
      if (gone) {
        if (e.running) e.stop()
        setStatus((s) => (s === 'ready' || s === 'loading' ? 'lost' : s))
        return
      }
      setStatus((s) => (s === 'lost' ? 'ready' : s))
      if (isMine()) {
        if (playingRef.current && visible.current) e.start()
        else e.draw('final')
      }
    }
    onLost.add(lose)
    if (lost) lose(true)
    return () => {
      onLost.delete(lose)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
      e.stop()
      e.canvas.remove()
    }
    // isMine reads a module variable and `mine`, which is this component's key (structureKey): nothing to re-run for
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gen])

  // a new protein
  useEffect(() => {
    const e = engine()
    if (!e) return
    let live = true
    const box = wrap.current
    if (e.running) e.stop()
    // shown already, or parsed and kept: no download
    const req = shownId === mine || isParsed(pdb.id, pdb.uniprot) ? null : fetchCif(pdb.id)
    ;(req ? req.text : Promise.resolve(''))
      .then((text) => {
        if (!live) return
        if (shownId !== mine) {
          e.setMolecule(loadEntry(text, pdb.id, pdb.uniprot, pdb.colorBy, pdb.gene), mine)
          shownId = mine
        }
        setLegend(e.legend)
        setStatus('ready')
        box?.setAttribute('data-ready', '1')
        if (playingRef.current && visible.current) e.start()
        else e.draw('final')
        const want = wantedLook()
        if (want !== e.look || (want === 'surface' && !e.hasSurface())) show(e, want)
        // a surface started for the last structure was stopped by setMolecule and will never finish
        else setBuilding(false)
      })
      .catch((err) => {
        if (!live) return
        const m = err instanceof Error ? err.message : String(err)
        if (m === CALLED_OFF) return
        setStatus('error')
        setMsg(m)
      })
    return () => {
      live = false
      // another box now: its download goes first, and this one stops if no one else wants it
      req?.release()
      box?.removeAttribute('data-ready')
    }
  }, [pdb.id, pdb.uniprot, pdb.colorBy, pdb.gene, mine, attempt, gen])

  const retry = () => {
    setStatus('loading')
    if (lost) {
      freshEngine()
      setGen((n) => n + 1)
    }
    setAttempt((n) => n + 1)
  }

  const pick = (next: Look) => {
    if (!shared || next === look) return
    chosen = next
    storeLook(next)
    show(shared, next)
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
        // a group, not an image: it takes the arrow keys, and its loading or error line is read out
        role="group"
        aria-roledescription="molecule viewer"
        aria-label={`${pdb.gene} structure, PDB ${pdb.id}, ${pdb.chains}. Drag or use the arrow keys to turn it.`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        <span className="mat-msg" role="status">
          {status === 'loading' && `Loading ${pdb.id} from the RCSB PDB…`}
          {status === 'error' && `Couldn’t load ${pdb.id}. ${msg}`}
          {status === 'nogl' && (
            <>
              This browser can’t draw the molecule live. See it at <a href={rcsbUrl(pdb.id)} target="_blank" rel="noreferrer">rcsb.org</a>.
            </>
          )}
          {status === 'lost' && 'The browser took back the molecule’s drawing surface. Try again to draw it.'}
        </span>
      </div>
      {status === 'ready' && legend.length > 0 && (
        <table className="legend" aria-label="Colour key">
          <tbody>
            {legend.map((r) => (
              <tr key={r.name}>
                <td className="sw">
                  <span className="swatches">
                    {r.colors.map((c, i) => (
                      <span key={i} className="swatch" style={{ background: c }} />
                    ))}
                  </span>
                </td>
                <td>{legendLabel(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="mat-ctl">
        {status === 'error' || status === 'lost' ? (
          <button type="button" className="btn" onClick={retry} data-tip={status === 'lost' ? 'Draw the molecule again' : `Ask the RCSB PDB for ${pdb.id} again`}>Try again</button>
        ) : status !== 'nogl' && (
          <button type="button" className="btn" onClick={toggle} disabled={status !== 'ready'} data-tip={playing ? 'Stop the turning' : 'Turn the molecule slowly'}>
            {playing ? 'Pause' : 'Turn'}
          </button>
        )}
        {(status === 'ready' || status === 'loading') && (
          <span className="seg" role="group" aria-label="Draw it as">
            <button type="button" className="btn" aria-pressed={look === 'atoms'} disabled={status !== 'ready'} onClick={() => pick('atoms')} data-tip="Every atom as a ball (spacefill)">
              Atoms
            </button>
            <button type="button" className="btn" aria-pressed={look === 'surface'} disabled={status !== 'ready'} onClick={() => pick('surface')} data-tip="A smooth skin over the atoms, built the first time you ask">
              Smooth surface
            </button>
          </span>
        )}
        {status === 'ready' && <span className="hint" aria-live="polite">{building ? 'Building the smooth surface…' : 'Drag sideways to turn it'}</span>}
      </div>
      {surfaceMsg && <p className="mat-note" role="status">{surfaceMsg}</p>}
    </div>
  )
}
