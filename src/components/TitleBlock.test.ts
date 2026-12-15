import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SHEET } from '../data/m124'
import TitleBlock from './TitleBlock'

/** the printed row under the title block, as plain text */
function footText(): string {
  const html = renderToStaticMarkup(createElement(TitleBlock, { selected: 'MIF' }))
  const foot = html.slice(html.indexOf('class="tb-foot"'))
  return foot.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ')
}

describe('the title block', () => {
  it('prints the source and the version, and no review note now that the texts are approved', () => {
    const t = footText()
    expect(t).toContain(SHEET.source)
    expect(t).toContain(`Pathway Explorer ${__APP_VERSION__}`)
    expect(t).not.toMatch(/review/i)
  })
})
