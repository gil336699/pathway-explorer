// Pathway Explorer: the drawing (board A), a detail sheet beside it, and the sheet's title block.
// The drawing itself is plain TypeScript (view/drawingView); React draws the panels around it.

import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import DetailSheet from './components/DetailSheet'
import ErrorBoundary from './components/ErrorBoundary'
import Help from './components/Help'
import HoverNote from './components/HoverNote'
import Search, { type SearchHandle } from './components/Search'
import TitleBlock from './components/TitleBlock'
import Tooltips from './components/Tooltips'
import { boxContent, kindOf, sheetOffers } from './data/content'
import { M124, SHEET } from './data/m124'
import type { LNode, Model, Trace } from './graph/layout'
import { canvasMeasure } from './graph/measure'
import { parse } from './graph/parse'
import { askCanExpand, askExpand, fullPageUrl, isEmbedded, onAway, openedByExplore, postHeight, tellEngaged } from './lib/embed'
import { entryOf, planLayers, type Layer } from './lib/layers'
import type { Findable } from './lib/search'
import { tryPrint } from './lib/print'
import { isStateHash, readHash, resolveBox, writeHash, type Theme } from './lib/state'
import { DrawingView, type DirMode, type Rect } from './view/drawingView'
import { flowFacts, regArrow } from './view/facts'

// an experiment, loaded only when it is opened from the help
const HoldSheet = lazy(() => import('./components/HoldSheet'))

const GRAPH = parse(M124)
const boxFor = (raw: string) => resolveBox(GRAPH.nodes, raw)
const EMBEDDED = isEmbedded()
/** a tab Explore opened from an embed: it offers Done to close itself */
const BACK = !EMBEDDED && openedByExplore()
const THEME_KEY = 'pathway-explorer:theme'
const SEEN_KEY = 'pathway-explorer:seen'
const PHONE = '(max-width: 719px)'
const touch = window.matchMedia('(hover: none)').matches

function storedTheme(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return t === 'blueprint' || t === 'light' ? t : null
  } catch {
    return null
  }
}

function store(key: string, v: string) {
  try {
    localStorage.setItem(key, v)
  } catch {
    // storage blocked (a partitioned iframe, private mode): the choice lasts for this visit
  }
}

const WHERE: Record<string, string> = { glia: 'in glia', neuron: 'in neurons', cause: 'among causes', shared: '' }

export default function App() {
  const first = useMemo(() => readHash(location.hash, boxFor), [])
  const [theme, setTheme] = useState<Theme>(first.theme ?? storedTheme() ?? 'light')
  const [dirMode, setDirMode] = useState<DirMode>(first.flow)
  const [dir, setDir] = useState<'LR' | 'TB'>('LR')
  const [sel, setSel] = useState<string | null>(first.sel)
  const [model, setModel] = useState<Model | null>(null)
  const [drawing, setDrawing] = useState<DrawingView | null>(null)
  const [trace, setTrace] = useState<Trace | null>(null)
  const [hover, setHover] = useState<{ id: string; rect: Rect; by: 'pointer' | 'keyboard' | null } | null>(null)
  const [hint, setHint] = useState('')
  // Explore: on a touch screen, an embed fills the screen so one finger can move the drawing
  const [full, setFull] = useState(false)
  const [canExpand, setCanExpand] = useState(false)
  // a tab opened to print, in a browser that prints only from a click (Safari): it asks for that click
  const [printAsk, setPrintAsk] = useState(false)
  // while that tab waits for the molecule, it says so
  const [printWait, setPrintWait] = useState(first.print)
  const [say, setSay] = useState('')
  const [help, setHelp] = useState(false)
  // "Hold it back": the arrows run, and the detail sheet gives its place to the treatments to hold
  const [hold, setHold] = useState(false)
  const [phone, setPhone] = useState(() => window.matchMedia(PHONE).matches)
  // a tab opened to print opens the phone sheet, so its structure loads (a closed sheet holds it back)
  const [sheetOpen, setSheetOpen] = useState(() => first.print && !!first.sel)
  /** the box a search found by one of its papers, and that paper, so the sheet marks it */
  const [found, setFound] = useState<{ id: string; paper: string } | null>(null)
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) === '1'
    } catch {
      return true
    }
  })
  const [room, setRoom] = useState({ width: 1000, height: 640 })
  const host = useRef<HTMLDivElement>(null)
  const appEl = useRef<HTMLDivElement>(null)
  const view = useRef<DrawingView | null>(null)
  const search = useRef<SearchHandle>(null)
  const hintTimer = useRef(0)
  const selRef = useRef<string | null>(first.sel)
  const phoneRef = useRef(false)

  // ---- the drawing ----
  const choose = useCallback((id: string | null, by: 'pointer' | 'keyboard' | 'search' | 'link' | 'address') => {
    const v = view.current
    if (!v) return
    setHold(false)
    if (id === selRef.current && id !== null) {
      if (by !== 'pointer' && by !== 'keyboard') {
        v.revealPath()
        v.focusBox(id)
      }
      return
    }
    const prev = selRef.current
    if (by !== 'search') setFound(null)
    v.setSelection(id)
    selRef.current = id
    setSel(id)
    setTrace(v.trace)
    // a phone's sheet covers the bottom of the drawing: its head (56 px), or most of it when a link opens it
    if (phoneRef.current) v.inset = !id ? 0 : by === 'link' ? Math.round(v.room().height * 0.72) : 56
    if (id && by !== 'pointer' && by !== 'keyboard') {
      v.revealPath()
      v.focusBox(id)
    }
    // the sheet goes (×, or Esc on one of its links): keyboard focus goes back to the box it was about
    if (!id && prev) {
      const a = document.activeElement
      if (!a || a === document.body || document.getElementById('sheet')?.contains(a)) v.focusBox(prev)
    }
    // a phone shows the sheet's head first, so the traced path stays in view; More opens it
    if (id && by === 'link') setSheetOpen(true)
    else if (!id) setSheetOpen(false)
    const m = v.model
    const n = id ? m?.byId.get(id) : null
    if (m && n && v.trace) {
      const f = flowFacts(m, n, v.trace)
      setSay(n.kind === 'drug' ? `${n.label} chosen. It acts on ${f.target.label}. Details are on the detail sheet.` : `${n.label} chosen. ${f.up} ${f.up === 1 ? 'leads' : 'lead'} to it, ${f.down} ${f.down === 1 ? 'follows' : 'follow'}. Details are on the detail sheet.`)
    } else if (!id) setSay('Path cleared.')
  }, [])

  const flash = useCallback((text: string) => {
    setHint(text)
    window.clearTimeout(hintTimer.current)
    hintTimer.current = window.setTimeout(() => setHint(''), 2600)
  }, [])

  useEffect(() => {
    const v = new DrawingView(
      host.current!,
      {
        onHover: (id, rect, by) => setHover(id && rect ? { id, rect, by } : null),
        onSelect: (id, by) => choose(id, by),
        onHint: (text) => flash(text),
        onEngage: () => EMBEDDED && tellEngaged(),
        onChange: () => {
          const vv = view.current
          if (!vv) return
          setDir(vv.dir)
          setModel(vv.model)
          setTrace(vv.trace)
          const r = vv.room()
          setRoom((p) => (p.width === r.width && p.height === r.height ? p : { width: r.width, height: r.height }))
        },
      },
      canvasMeasure(),
      EMBEDDED,
    )
    view.current = v
    v.kindOf = kindOf
    if (EMBEDDED && touch) v.touchHint = 'Tap Explore, then move the drawing with one finger'
    // the Explore or Done button sits at the top right: the opening view starts just below it
    if ((EMBEDDED || BACK) && touch) v.top = 34
    v.setGraph(GRAPH, first.flow)
    if (first.sel) {
      v.setSelection(first.sel)
      v.home()
    }
    setDrawing(v)
    setModel(v.model)
    setTrace(v.trace)
    setDir(v.dir)
    return () => {
      v.destroy()
      view.current = null
    }
  }, [choose, first, flash])

  useEffect(() => {
    view.current?.setDirMode(dirMode)
  }, [dirMode])

  // ---- theme, address, phone ----
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  // choosing a box is a step the browser's Back button undoes; flow and theme only rewrite the current step. A step
  // taken by Back or Forward already has its address, so nothing is written then. What is open over the drawing is a
  // step too (lib/layers), so Back closes it first.
  const hashSel = useRef(first.sel)
  const sheetUp = phone && !!sel && sheetOpen
  const stepping = useRef(false)
  const stepTimer = useRef(0)
  /** the entry the page is on, to know at popstate which one it left */
  const here = useRef(entryOf(null))
  const [stepped, setStepped] = useState(0)
  useEffect(() => {
    // a step back is on its way: what follows is written once it has landed
    if (stepping.current) return
    const want: Layer[] = []
    if (full) want.push('full')
    if (sheetUp) want.push('sheet')
    if (hold) want.push('hold')
    if (help) want.push('help')
    const h = writeHash({ sel, flow: dirMode, theme: theme === 'blueprint' ? theme : null })
    const newBox = sel !== hashSel.current
    hashSel.current = sel
    const same = h === location.hash || (h === '' && !location.hash)
    const url = h || location.pathname + location.search
    // a spent step is used again only if the page around the frame hasn't taken one of its own since
    // Safari throws when a page writes its history too often (100 times in 10 s): the drawing goes on without that step
    try {
      if (!history.state) history.replaceState(entryOf(null), '')
      const len = (history.state as { len?: number } | null)?.len
      const cur = entryOf(history.state)
      const ops = planLayers({ ...cur, spent: cur.spent && len === history.length }, want, newBox && !same, EMBEDDED)
      if (!same && !newBox) history.replaceState(history.state, '', url)
      for (const { op, entry } of ops) {
        if (op === 'push') {
          history.pushState(entry, '', url)
          if (EMBEDDED && entry.own) history.replaceState({ ...entry, len: history.length }, '', url)
        } else if (op === 'replace') history.replaceState({ ...entry, len }, '', url)
        else {
          stepping.current = true
          history.back()
          // if the step never lands, carry on without it
          window.clearTimeout(stepTimer.current)
          stepTimer.current = window.setTimeout(() => {
            if (!stepping.current) return
            stepping.current = false
            setStepped((n) => n + 1)
          }, 1000)
        }
      }
    } catch {
      // the next change writes the address again
    }
    here.current = entryOf(history.state)
  }, [sel, dirMode, theme, full, sheetUp, hold, help, stepped])
  useEffect(() => {
    const mq = window.matchMedia(PHONE)
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  // keep the drawing's room under a phone's sheet in step with the sheet opening and closing
  useEffect(() => {
    phoneRef.current = phone
    // the treatments' sheet keeps the drawing above itself
    if (hold) return
    const sync = () => {
      const v = view.current
      if (v) v.inset = phone && sel ? (sheetOpen ? Math.round(v.room().height * 0.72) : 56) : 0
    }
    sync()
    // More: the chosen box stays in sight above the sheet
    const v = view.current
    if (v && phone && sel && sheetOpen) v.keepInView(sel)
    // Explore and a turned phone change the room after this runs: the frame's resize brings the inset up to date
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [phone, sel, sheetOpen, hold])
  // "Hold it back" closed: the drawing goes back to the view it had, once the page around it is back to size
  const wasHold = useRef(false)
  useLayoutEffect(() => {
    const v = view.current, was = wasHold.current
    wasHold.current = hold
    if (!v || hold || !was) return
    const bar = appEl.current!.querySelector('.bar') as HTMLElement
    appEl.current!.style.setProperty('--bar-h', bar.offsetHeight + 'px')
    v.inset = phone && selRef.current ? (sheetOpen ? Math.round(v.room().height * 0.72) : 56) : 0
    v.comeBack()
    if (document.activeElement && document.activeElement !== document.body) return
    if (selRef.current) v.focusBox(selRef.current)
    else (bar.querySelector('[aria-label^="Help"]') as HTMLElement | null)?.focus()
  }, [hold, phone, sheetOpen])
  // in a very short window (a phone zoomed to 400%) the sheet's head can sit below the screen: bring it up
  useEffect(() => {
    if (!phone || !sel) return
    const id = requestAnimationFrame(() => {
      const side = document.getElementById('sheet')
      if (!side) return
      const over = side.getBoundingClientRect().top + 56 - window.innerHeight
      if (over > 0) window.scrollBy({ top: over, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(id)
  }, [phone, sel])
  useEffect(() => (EMBEDDED ? postHeight(appEl.current!) : undefined), [])
  useEffect(() => (EMBEDDED && touch ? askCanExpand(() => setCanExpand(true)) : undefined), [])
  useEffect(() => view.current?.setInPage(EMBEDDED && !full), [full])
  useEffect(() => (EMBEDDED ? onAway(() => view.current?.disengage()) : undefined), [])
  // the toolbar's real height, so a phone's drawing fills the screen under it exactly
  useEffect(() => {
    const bar = appEl.current!.querySelector('.bar') as HTMLElement
    const ro = new ResizeObserver(() => appEl.current?.style.setProperty('--bar-h', bar.offsetHeight + 'px'))
    ro.observe(bar)
    return () => ro.disconnect()
  }, [])
  // the address changed under the page: Back or Forward, or a link pasted into the address bar of an open tab
  const readAddress = useCallback(() => {
    if (!isStateHash(location.hash)) return
    const h = readHash(location.hash, boxFor)
    setDirMode(h.flow)
    if (h.theme) setTheme(h.theme)
    // the address now says what it means (a box written by hand, or one that doesn't exist, is put right)
    hashSel.current = h.sel
    if (h.sel !== selRef.current) choose(h.sel, 'address')
    const tidy = writeHash({ sel: h.sel, flow: h.flow, theme: h.theme ?? (document.documentElement.dataset.theme === 'blueprint' ? 'blueprint' : null) })
    try {
      if (tidy !== location.hash) history.replaceState(history.state, '', tidy || location.pathname + location.search)
    } catch {
      // written too often, as above
    }
  }, [choose])
  useEffect(() => {
    window.addEventListener('hashchange', readAddress)
    return () => window.removeEventListener('hashchange', readAddress)
  }, [readAddress])
  useEffect(() => {
    const on = () => {
      const left = here.current
      here.current = entryOf(history.state)
      if (stepping.current) {
        window.clearTimeout(stepTimer.current)
        stepping.current = false
        setStepped((n) => n + 1)
        return
      }
      const open = entryOf(history.state).layers
      if (!open.includes('help')) setHelp(false)
      if (!open.includes('hold')) setHold(false)
      if (!open.includes('sheet')) setSheetOpen(false)
      if (!open.includes('full')) {
        setFull((f) => {
          if (f) askExpand(false)
          return false
        })
      }
      // with the layers, before anything is written: the address effect would put the old box back over the new address
      // Back that only closed something keeps the flow and look chosen meanwhile: the address is written from them. A
      // pasted link comes with no state
      if (left.own && history.state && readHash(location.hash, boxFor).sel === selRef.current) setStepped((n) => n + 1)
      else readAddress()
    }
    window.addEventListener('popstate', on)
    return () => window.removeEventListener('popstate', on)
  }, [readAddress])

  // ---- printing: the drawing sized to its paper, then put back ----
  useEffect(() => {
    let restore: (() => void) | null = null
    const before = () => {
      // a second beforeprint without an afterprint: the drawing is laid out for paper already
      if (restore) return
      // paper gets the drawing and the chosen box, not the running arrows
      flushSync(() => setHold(false))
      restore = view.current?.preparePrint() ?? null
    }
    const after = () => {
      restore?.()
      restore = null
    }
    window.addEventListener('beforeprint', before)
    window.addEventListener('afterprint', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('afterprint', after)
    }
  }, [])
  // opened from an embed to print: wait for the molecule (or 6 s), then print once
  useEffect(() => {
    if (!first.print) return
    let tries = 0
    const t = window.setInterval(() => {
      tries++
      const needsMol = !!document.querySelector('.turntable .mat')
      const ready = !needsMol || document.querySelector('.turntable .mat[data-ready]')
      if (ready || tries > 24) {
        window.clearInterval(t)
        setPrintWait(false)
        // the address effect has already dropped print=1, so a reload won't print again. Safari ignores a print
        // that isn't from a click, so if printing didn't start, the tab offers a Save as PDF button instead
        window.setTimeout(() => {
          if (!tryPrint()) setPrintAsk(true)
        }, 300)
      }
    }, 250)
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const print = () => {
    if (EMBEDDED) {
      window.open(fullPageUrl(writeHash({ sel, flow: dirMode, print: true })), '_blank', 'noopener')
      return
    }
    window.print()
  }

  // a tab Explore opened knows it from back=1, read once at start; the address drops it, so a link copied from this
  // tab doesn't show a Done button that can't close a tab nobody's script opened
  useEffect(() => {
    if (!BACK) return
    const u = new URL(location.href)
    u.searchParams.delete('back')
    history.replaceState(history.state, '', u.pathname + u.search + u.hash)
  }, [])

  // ---- keys ----
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.closest('input, textarea, select, [contenteditable="true"]')
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // the Save as PDF banner closes first, and the chosen box stays for when the reader prints
      if (e.key === 'Escape' && printAsk) {
        setPrintAsk(false)
        e.preventDefault()
        return
      }
      // the help dialog has the keys while it is open (it closes itself on Esc)
      if (help) return
      if (hold && e.key === 'Escape') {
        setHold(false)
        e.preventDefault()
        return
      }
      // Explore fills the screen like a dialog: Tab goes round inside it, and Esc goes back to the page
      if (full && e.key === 'Tab' && appEl.current) {
        const all = [...appEl.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')]
          .filter((x) => x.getClientRects().length > 0)
        const i = all.indexOf(document.activeElement as HTMLElement)
        if (all.length && e.shiftKey && i <= 0) {
          e.preventDefault()
          all[all.length - 1].focus()
        } else if (all.length && !e.shiftKey && (i === -1 || i === all.length - 1)) {
          e.preventDefault()
          all[0].focus()
        }
        return
      }
      if (full && e.key === 'Escape') {
        askExpand(false)
        setFull(false)
        e.preventDefault()
        return
      }
      if (e.key === 'Escape') {
        if (selRef.current) {
          choose(null, 'keyboard')
          e.preventDefault()
        }
        return
      }
      if (typing) return
      if (e.key === '/') {
        e.preventDefault()
        search.current?.focus()
      } else if (e.key === '?') {
        e.preventDefault()
        setHelp(true)
      } else if (e.key === 'f' || e.key === 'F') view.current?.fit()
      else if (e.key === '+' || e.key === '=') view.current?.zoomAt(1.25)
      else if (e.key === '-' || e.key === '_') view.current?.zoomAt(0.8)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [help, choose, full, printAsk, hold])

  // ---- derived ----
  const node: LNode | null = (sel && model?.byId.get(sel)) || null
  const items: Findable[] = useMemo(() => {
    if (!model) return []
    // copies with the same name and note (NLRP3 in glia and in neurons) say where they sit
    const key = (n: LNode) => n.label + '\u0000' + (n.sub ?? '')
    const count = new Map<string, number>()
    for (const n of model.nodes) count.set(key(n), (count.get(key(n)) ?? 0) + 1)
    return model.nodes.map((n) => ({
      id: n.id,
      label: n.label,
      sub: n.sub,
      kind: n.kind,
      where: (count.get(key(n)) ?? 0) > 1 ? WHERE[n.g ?? ''] || null : null,
    }))
  }, [model])
  const selectedText = useMemo(() => {
    if (hold) return 'Hold it back: the arrows after α-Syn aggregation'
    if (!model || !node || !trace) return 'Nothing: choose a box to trace its path'
    const f = flowFacts(model, node, trace)
    if (node.kind === 'drug') return `${node.label}: acts on ${f.target.label}`
    return `${regArrow(node)}${node.label}${node.sub ? ' ' + node.sub : ''}`
  }, [model, node, trace, hold])

  const hoverNode = hover && model ? model.byId.get(hover.id) : null
  const hoverC = hoverNode ? boxContent(hoverNode) : null

  /** Explore: the page around the embed fills the screen with it, or, if it can't, the explorer opens in its own tab */
  const explore = () => {
    if (canExpand) {
      askExpand(true)
      setFull(true)
    } else window.open(fullPageUrl(writeHash({ sel, flow: dirMode }), true), '_blank')
  }
  const unexplore = () => {
    askExpand(false)
    setFull(false)
  }
  /** Done in a tab Explore opened: a tab a script opened may close itself; if the browser says no, say how */
  const closeTab = () => {
    window.close()
    window.setTimeout(() => flash('Close this tab to go back to the page'), 300)
  }

  const dismissSeen = () => {
    setSeen(true)
    store(SEEN_KEY, '1')
  }

  const FLOWS: [DirMode, string, string][] = [
    ['auto', 'Auto', 'Pick the flow that fits the window best'],
    ['LR', 'Right', 'Flow from left to right'],
    ['TB', 'Down', 'Flow from top to bottom'],
  ]

  return (
    <div ref={appEl} className={'app' + (EMBEDDED ? ' embedded' : '') + (full ? ' exploring' : '') + (phone ? ' is-phone' : '') + (sel ? ' has-sel' : '') + (hold ? ' holding' : '')}>
      <a
        className="skip"
        href="#sheet"
        onClick={(e) => {
          // focus the sheet without touching the address, which holds the chosen box
          e.preventDefault()
          document.getElementById('sheet')?.focus()
        }}
      >
        Skip to the detail sheet
      </a>
      <header className="bar" aria-label="Drawing controls">
        <h1 className="sr-only">Pathway Explorer: {SHEET.title}</h1>
        <Search
          ref={search}
          items={items}
          onPick={(id, paper) => {
            setFound(paper ? { id, paper } : null)
            choose(id, 'search')
          }}
        />
        <div className="grp" role="group" aria-label="Flow">
          <span className="lbl" aria-hidden="true">Flow</span>
          <div className="seg">
            {FLOWS.map(([m, label, tip]) => (
              <button
                key={m}
                type="button"
                className="btn"
                aria-pressed={dirMode === m}
                onClick={() => setDirMode(m)}
                data-tip={m === 'auto' ? `${tip} (now ${dir === 'LR' ? 'right' : 'down'})` : tip}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grp" role="group" aria-label="View">
          <span className="lbl" aria-hidden="true">View</span>
          <div className="seg">
            <button type="button" className="btn" onClick={() => view.current?.fit()} data-tip="Fit the whole drawing" data-key="F">Fit</button>
            <button type="button" className="btn" onClick={() => view.current?.zoomAt(0.8)} aria-label="Zoom out" data-tip="Zoom out" data-key="−">−</button>
            <button type="button" className="btn" onClick={() => view.current?.zoomAt(1.25)} aria-label="Zoom in" data-tip="Zoom in" data-key="+">+</button>
          </div>
        </div>
        <div className="grp" role="group" aria-label="Path">
          <span className="lbl" aria-hidden="true">Path</span>
          <div className="seg">
            {/* aria-disabled rather than disabled, so keyboard users can still reach them and hear why */}
            <button type="button" className="btn" onClick={() => sel && !hold && view.current?.revealPath(true, true)} aria-disabled={!sel || hold} aria-description={sel ? undefined : 'Choose a box first'} data-tip={hold ? 'Press Done first' : sel ? 'Frame the chosen box’s path' : 'Choose a box first'}>Frame</button>
            <button type="button" className="btn" onClick={() => sel && !hold && choose(null, 'pointer')} aria-disabled={!sel || hold} aria-description={sel ? undefined : 'Nothing is chosen'} data-tip={hold ? 'Press Done first' : sel ? 'Clear the path' : 'Nothing is chosen'} data-key="Esc">Clear</button>
          </div>
        </div>
        <div className="grp end">
        <button
          type="button"
          className="btn"
          aria-pressed={theme === 'blueprint'}
          onClick={() => {
            const t = theme === 'blueprint' ? 'light' : 'blueprint'
            setTheme(t)
            store(THEME_KEY, t)
          }}
          data-tip={theme === 'blueprint' ? 'Back to blue lines on white' : 'White lines on Heritage Blue, like the site\u2019s footer'}
        >
          Dark
        </button>
        <button type="button" className="btn" onClick={print} data-tip={EMBEDDED ? 'Opens the explorer in its own tab to save a PDF' : 'Opens your browser\u2019s print dialog: choose Save as PDF there. The sheet, and the detail if a box is chosen, fit Letter or A4'}>
          {/* one inline run: the button is a flex box, whose gap would widen the space between flex items */}
          <span><span className="long">Save as </span>PDF</span>
        </button>
        {EMBEDDED && (
          <a className="btn" href={fullPageUrl(writeHash({ sel, flow: dirMode }))} target="_blank" rel="noreferrer" aria-label="Open full page in a new tab" data-tip="Open the explorer in its own tab">
            <span>Open<span className="long"> full page</span></span>
          </a>
        )}
        <button type="button" className="btn" onClick={() => setHelp(true)} aria-label="Help and shortcuts" data-tip="Help and shortcuts" data-key="?">?</button>
        </div>
      </header>

      <main className="work">
        <div className="stage" role="region" aria-label={`${SHEET.title}, sheet ${SHEET.id}`}>
          <div className="host" ref={host} />
          {hover && hoverNode && hover.id !== sel && (
            <HoverNote
              rect={hover.rect}
              room={room}
              by={hover.by}
              offers={sheetOffers(hoverNode)}
              title={`${regArrow(hoverNode)}${hoverNode.label}${hoverNode.sub ? ' ' + hoverNode.sub : ''}`}
              note={hoverC?.note ?? (hoverNode.host ? `A treatment that acts on ${hoverNode.host.label}` : kindOf(hoverNode).replace(/^./, (c) => c.toUpperCase()))}
            />
          )}
          {hint && <div className="hint-toast" role="status">{hint}</div>}
          {printWait && !printAsk && (
            <div className="quick print-ask" role="status">Preparing the PDF…</div>
          )}
          {printAsk && (
            <div className="quick print-ask" role="dialog" aria-label="Save as PDF">
              <span>Ready to save. Your browser needs one click to open its print dialog, where you choose Save as PDF.</span>
              {/* focus goes to Save as PDF: it is the one thing this tab was opened for */}
              <button type="button" className="btn primary" autoFocus onClick={() => { setPrintAsk(false); window.print() }}>
                Save as PDF
              </button>
              <button type="button" className="btn" onClick={() => setPrintAsk(false)}>Not now</button>
            </div>
          )}
          {EMBEDDED && touch && (
            <button type="button" className="btn explore" onClick={full ? unexplore : explore} aria-label={full ? 'Done: back to the page' : 'Explore: fill the screen with the drawing'}>
              {full ? 'Done' : 'Explore'}
            </button>
          )}
          {BACK && touch && (
            <button type="button" className="btn explore" onClick={closeTab}>Done</button>
          )}
          {phone && !seen && !sel && !printAsk && !hold && (
            <div className="quick" role="note" aria-label="Quick start">
              {touch ? (
                <ol className="qsteps">
                  <li><b>Tap</b> a box to trace its path</li>
                  <li><b>Open</b> its detail sheet for publications and structure</li>
                  <li><b>Pinch</b> to zoom, {EMBEDDED && !full ? 'tap Explore to move' : 'drag to move'}</li>
                </ol>
              ) : (
                <ol className="qsteps">
                  <li><b>Hover</b> a box for a note</li>
                  <li><b>Click</b> it to trace its path</li>
                  <li><b>Read</b> its publications and structure on the detail sheet</li>
                </ol>
              )}
              <button type="button" className="btn" onClick={dismissSeen}>Got it</button>
            </div>
          )}
        </div>
        <div className="rule-v" aria-hidden="true" />
        <div id="sheet" tabIndex={-1} className={'side' + (phone ? ' phone' : '') + (phone && sheetOpen && sel ? ' open' : '')}>
          {hold && drawing ? (
            <ErrorBoundary fallback={() => (
              <section className="sheet">
                <h2 className="sheet-title">This didn’t load</h2>
                <p className="desc">Check the connection, then reload the page.</p>
                <button type="button" className="btn" onClick={() => setHold(false)}>Back to the drawing</button>
              </section>
            )}
            >
              <Suspense fallback={null}>
                <HoldSheet graph={GRAPH} view={drawing} phone={phone} touch={touch} onClose={() => setHold(false)} />
              </Suspense>
            </ErrorBoundary>
          ) : (
            <DetailSheet
              model={model}
              node={node}
              trace={trace}
              onJump={(id) => choose(id, 'link')}
              onClose={() => choose(null, 'pointer')}
              phone={phone}
              touch={touch}
              embedded={EMBEDDED && !full}
              open={sheetOpen}
              onToggle={() => setSheetOpen((o) => !o)}
              found={found && found.id === sel ? found.paper : null}
            />
          )}
        </div>
      </main>

      <TitleBlock selected={selectedText} labLink={!EMBEDDED} />
      <div className="sr-only" aria-live="polite">{say}</div>
      <Help open={help} touch={touch} embedded={EMBEDDED && !full} onClose={() => setHelp(false)} onHold={EMBEDDED ? undefined : () => {
        // before the page makes room for the treatments
        view.current?.remember()
        setHelp(false)
        setHold(true)
      }} />
      <Tooltips />
    </div>
  )
}
