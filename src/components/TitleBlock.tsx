// The sheet's title block, as on a drawing set: title, sheet number, key, what is selected and credits. The source row shows only in print.

import { SHEET } from '../data/m124'

interface Props {
  selected: string
  /** outside the lab's page, the credit links back to the lab's site */
  labLink?: boolean
}

export default function TitleBlock({ selected, labLink }: Props) {
  return (
    <footer className="tblock" aria-label="Title block">
      <div className="tb-title">
        <span className="k">Title</span>
        <b>{SHEET.title}</b>
      </div>
      <div className="tb-sheet">
        <span className="k">Sheet</span>
        <span className="num">{SHEET.id}</span>
      </div>
      <div className="tb-key">
        <span className="k">Key</span>
        <svg viewBox="0 0 300 36" width="300" height="36" role="img" aria-label="Key: a line with an arrowhead leads to; a dashed line loops back; a red line with a bar blocks; ↑ raised, ↓ lowered; red tables list treatments">
          <g className="key-ink">
            <path d="M2 8H18" />
            <polygon points="23,8 16,5 16,11" className="fill" />
            <path d="M100 8H116" strokeDasharray="4 3" />
            <polygon points="121,8 114,5 114,11" className="fill" />
          </g>
          <g className="key-red">
            <path d="M200 8H216" />
            <rect x="216" y="2.5" width="2" height="11" className="fill" />
          </g>
          <g className="key-txt">
            <text x="28" y="12">leads to</text>
            <text x="126" y="12">loops back</text>
            <text x="224" y="12">blocks</text>
            <text x="2" y="31">↑ raised</text>
            <text x="58" y="31">↓ lowered</text>
            <text x="126" y="31" className="red">red table: treatments</text>
          </g>
        </svg>
      </div>
      <div className="tb-sel" aria-live="off">
        <span className="k">Selected</span>
        <span>{selected}</span>
      </div>
      <div className="tb-credit">
        <span className="k">Credits</span>
        {/* no-break spaces: a narrow column or an A4 print breaks the line between roles, never inside a name */}
        <span>Research {labLink ? <a href="https://www.thedawsonlab.org/">The{'\u00a0'}BRAIN{'\u00a0'}Lab</a> : <>The{'\u00a0'}BRAIN{'\u00a0'}Lab</>}</span>
        {/* the two roles wrap as wholes, so no dot is left at the end of a line */}
        <span className="roles">
          <span>Design{'\u00a0'}Gilbert{'\u00a0'}Chen</span>
          <span>Code{'\u00a0'}Claude</span>
        </span>
      </div>
      <div className="tb-foot">
        <span>
          Source{' '}
          {SHEET.sourceUrl ? (
            <a href={SHEET.sourceUrl} target="_blank" rel="noreferrer">{SHEET.source}</a>
          ) : (
            SHEET.source
          )}
        </span>
        <span>Pathway Explorer {__APP_VERSION__} · MIT</span>
      </div>
    </footer>
  )
}
