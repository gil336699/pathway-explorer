// The note beside a hovered or focused box: its name in mono, one line on what it is, and how to see more.

import type { Rect } from '../view/drawingView'

interface Props {
  rect: Rect
  title: string
  note: string
  by: 'pointer' | 'keyboard' | null
  /** what its detail sheet holds: "its publications and structure", "its lab publications"… */
  offers: string
  room: { width: number; height: number }
}

const W = 248

export default function HoverNote({ rect, title, note, by, offers, room }: Props) {
  // right of the box if it fits, else left, else under it
  let x = rect.x + rect.w + 12
  let y = rect.y + rect.h / 2 - 30
  if (x + W > room.width - 8) x = rect.x - W - 12
  if (x < 8) {
    x = Math.max(8, Math.min(room.width - W - 8, rect.x + rect.w / 2 - W / 2))
    y = rect.y + rect.h + 10
  }
  y = Math.max(8, Math.min(room.height - 96, y))
  const more = `${by === 'keyboard' ? 'Press Enter' : 'Click'} for ${offers}`
  return (
    <div className="note" style={{ left: x, top: y, width: W }} aria-hidden="true">
      <span className="t">{title}</span>
      {note && <span className="d">{note}</span>}
      <span className="h">{more}</span>
    </div>
  )
}
