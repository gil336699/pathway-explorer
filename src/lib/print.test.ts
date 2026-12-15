import { describe, expect, it } from 'vitest'
import { tryPrint } from './print'

// a stand-in window whose print() behaves like a given browser
function browser(print: (fire: () => void) => void) {
  const heard = new Set<() => void>()
  const w = {
    addEventListener: (t: string, f: () => void) => t === 'beforeprint' && heard.add(f),
    removeEventListener: (_t: string, f: () => void) => heard.delete(f),
    print: () => print(() => heard.forEach((f) => f())),
  }
  return { w: w as unknown as Window, heard }
}

describe('printing from the tab the lab page opened', () => {
  it('knows printing started when the browser prints on request (Chrome, Firefox)', () => {
    const b = browser((fire) => fire())
    expect(tryPrint(b.w)).toBe(true)
    expect(b.heard.size).toBe(0) // tidies its listener away
  })
  it('knows printing didn’t start when the browser ignores a print that isn’t from a click (Safari)', () => {
    const b = browser(() => {})
    expect(tryPrint(b.w)).toBe(false)
    expect(b.heard.size).toBe(0)
  })
})
