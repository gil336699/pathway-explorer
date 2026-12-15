// One tooltip layer for every control with data-tip (and its shortcut in data-key): native title tooltips are slow,
// missing on touch and can't be styled. Shows after a short wait on hover, at once on keyboard focus.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

interface Tip { text: string; key: string | null; x: number; y: number; below: boolean }

export default function Tooltips() {
  const [tip, setTip] = useState<Tip | null>(null)
  const timer = useRef(0)
  const tipEl = useRef<HTMLDivElement>(null)
  // centred on its control, but never past the window's edge (a narrow window, a control at its side)
  useLayoutEffect(() => {
    const el = tipEl.current
    if (!el) return
    el.style.marginLeft = '0px'
    const r = el.getBoundingClientRect()
    const dx = r.left < 8 ? 8 - r.left : r.right > window.innerWidth - 8 ? window.innerWidth - 8 - r.right : 0
    el.style.marginLeft = dx + 'px'
  })
  useEffect(() => {
    let cur: Element | null = null
    const show = (el: Element, delay: number) => {
      window.clearTimeout(timer.current)
      cur = el
      timer.current = window.setTimeout(() => {
        if (cur !== el || !el.isConnected) return
        const r = el.getBoundingClientRect()
        const below = r.top < 60
        setTip({ text: el.getAttribute('data-tip') ?? '', key: el.getAttribute('data-key'), x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below })
      }, delay)
    }
    const hide = () => {
      window.clearTimeout(timer.current)
      cur = null
      setTip(null)
    }
    const over = (e: PointerEvent) => {
      // touch and pen taps fire pointerover too, and nothing would ever hide the tip again
      if (e.pointerType !== 'mouse') return
      const el = (e.target as Element | null)?.closest?.('[data-tip]')
      if (el && el !== cur) show(el, 450)
      else if (!el && cur) hide()
    }
    const focus = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('[data-tip]')
      if (el && (e.target as Element).matches(':focus-visible')) show(el, 0)
      else hide()
    }
    const key = () => hide()
    document.addEventListener('pointerover', over)
    document.addEventListener('pointerdown', hide)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', hide, true)
    return () => {
      document.removeEventListener('pointerover', over)
      document.removeEventListener('pointerdown', hide)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', hide, true)
    }
  }, [])
  if (!tip || !tip.text) return null
  const left = Math.max(8, Math.min(window.innerWidth - 8, tip.x))
  return (
    <div ref={tipEl} className={'tip' + (tip.below ? ' below' : '')} role="tooltip" style={{ left, top: tip.y }}>
      {tip.text}
      {tip.key && <kbd>{tip.key}</kbd>}
    </div>
  )
}
