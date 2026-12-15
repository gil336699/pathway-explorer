// The ? dialog: how to read and use the drawing, and the shortcuts. A native modal dialog, so focus stays inside.

import { useEffect, useRef } from 'react'
import { SHEET } from '../data/m124'
import { DRAFT } from '../data/content'

interface Props {
  open: boolean
  /** a touch screen: tap rather than hover and click */
  touch: boolean
  onClose(): void
}

const KEYS: [string, string][] = [
  ['/', 'Find a protein, step or paper'],
  ['F', 'Fit the whole drawing'],
  ['+  −', 'Zoom in and out'],
  ['Arrow keys', 'Move between boxes: the arrow along the flow (→, or ↓ when it runs down) follows it, the opposite one goes back; dashed loop lines are skipped'],
  ['Enter', 'Choose the focused box'],
  ['Esc', 'Clear the path'],
  ['?', 'This help'],
]

export default function Help({ open, touch, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="help" aria-labelledby="help-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="help-in">
        <div className="sheet-head">
          <span className="sheetno">Help</span>
          <button type="button" className="btn x" onClick={onClose} aria-label="Close help">×</button>
        </div>
        <h2 id="help-title" className="sheet-title">Reading the drawing</h2>
        {touch ? (
          <ol className="steps">
            <li><b>Tap a box</b> to trace its path: what leads to it and what follows stay dark, the rest fades.</li>
            <li><b>Open its detail sheet</b> (More, at the bottom): what it does, its structure turning live, and the lab’s papers.</li>
            <li><b>Pinch</b> to zoom and drag to move the drawing.</li>
          </ol>
        ) : (
          <ol className="steps">
            <li><b>Hover a box</b> for a one-line note.</li>
            <li><b>Click it</b> to trace its path: what leads to it and what follows stay dark, the rest fades.</li>
            <li><b>Read the detail sheet</b>: what it does, its structure turning live, and the lab’s papers.</li>
          </ol>
        )}
        <p>Lines with an arrowhead lead to the next step. Dashed lines loop back to an earlier one. A red line ending in a bar blocks a step; the red tables list the treatments being studied for that step. ↑ and ↓ mark a level or activity that is raised or lowered in disease.</p>
        <p>Drag to move the drawing. Pinch, or hold ⌘ or Ctrl and scroll, to zoom. On a page that holds the drawing, use two fingers to move it.</p>
        {/* a touch screen has no keyboard to speak of */}
        {!touch && (
          <>
            <h3>Shortcuts</h3>
            <table className="keys">
              <tbody>
                {KEYS.map(([k, v]) => (
                  <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {/* the source, version and review note, which the printed title block carries on paper */}
        <h3>About this drawing</h3>
        <p className="about">
          Source:{' '}
          {SHEET.sourceUrl ? <a href={SHEET.sourceUrl} target="_blank" rel="noreferrer">{SHEET.source}</a> : SHEET.source}.
          {' '}Pathway Explorer {__APP_VERSION__}, MIT license.
          {DRAFT && ' The texts are being reviewed with the lab.'}
        </p>
      </div>
    </dialog>
  )
}
