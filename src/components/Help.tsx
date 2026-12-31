// The ? dialog: how to read and use the drawing, and the shortcuts. A native modal dialog, so focus stays inside.

import { useEffect, useRef } from 'react'

interface Props {
  open: boolean
  /** a touch screen: tap rather than hover and click */
  touch: boolean
  /** inside the lab's page, where one finger scrolls the page and two move the drawing */
  embedded: boolean
  onClose(): void
  /** opens the experiment; missing inside the lab's page, which doesn't offer it */
  onHold?(): void
}

const KEYS: [string, string][] = [
  ['/', 'Find a box or publication'],
  ['F', 'Fit the whole drawing'],
  ['+  −', 'Zoom in and out'],
  ['Arrow keys', 'Move between boxes: the arrow along the flow (→, or ↓ when it runs down) follows it, the opposite one goes back; dashed loop lines are skipped'],
  ['Enter', 'Choose the focused box'],
  ['Arrow keys, on a molecule', 'Turn it'],
  ['Esc', 'Clear the path'],
  ['?', 'This help'],
]

export default function Help({ open, touch, embedded, onClose, onHold }: Props) {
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
            <li><b>Open its detail sheet</b> (More, at the bottom): what it does, its structure turning live, and the lab’s publications.</li>
            <li><b>Pinch</b> to zoom, and {embedded ? 'tap Explore to move the drawing with one finger (or use two fingers here)' : 'drag to move the drawing'}.</li>
          </ol>
        ) : (
          <ol className="steps">
            <li><b>Hover a box</b> for a one-line note.</li>
            <li><b>Click it</b> to trace its path: what leads to it and what follows stay dark, the rest fades.</li>
            <li><b>Read the detail sheet</b>: what it does, its structure turning live, and the lab’s publications.</li>
          </ol>
        )}
        <p>Lines with an arrowhead lead to the next step. Dashed lines loop back to an earlier one. A red line ending in a bar blocks a step; the red tables list the treatments being studied for that step. ↑ and ↓ mark a level or activity that is raised or lowered in disease.</p>
        <p>{touch ? (embedded ? 'Here one finger scrolls the page and two fingers move the drawing. Tap Explore to fill the screen with the drawing: there one finger moves it, a pinch zooms, and Done goes back.' : 'Drag to move the drawing and pinch to zoom.') : embedded ? 'Drag to move the drawing. Click it, then scroll to zoom; until you do, scrolling moves the page. Pinch on a trackpad zooms any time.' : 'Drag to move the drawing. Scroll, or pinch on a trackpad, to zoom.'}</p>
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
        {onHold && (
          <div className="trial">
            <h3>An experiment</h3>
            <p><b>Hold it back.</b> The arrows run by themselves. Hold a treatment to close its step; let go, and it opens again.</p>
            <button type="button" className="btn" onClick={() => {
              // closed first: a closing dialog hands focus back, which would take it from what opens
              ref.current?.close()
              onHold()
            }}
            >
              Try it
            </button>
          </div>
        )}
      </div>
    </dialog>
  )
}
