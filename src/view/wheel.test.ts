import { describe, expect, it } from 'vitest'
import { wheelAction, wheelFactor } from './wheel'

const plain = { ctrlKey: false, metaKey: false }

describe('scrolling over the drawing', () => {
  it('zooms in the explorer on its own page, with no key held', () => {
    expect(wheelAction(plain, false, false)).toBe('zoom')
  })
  it('on a page that holds the drawing, scrolls the page until the reader clicks in the drawing', () => {
    expect(wheelAction(plain, true, false)).toBe('page')
    expect(wheelAction(plain, true, true)).toBe('zoom')
  })
  it('always zooms for a pinch or ⌘ / Ctrl + wheel', () => {
    expect(wheelAction({ ctrlKey: true, metaKey: false }, true, false)).toBe('zoom')
    expect(wheelAction({ ctrlKey: false, metaKey: true }, true, false)).toBe('zoom')
  })
})

describe('how far a scroll zooms', () => {
  const at = (deltaY: number, deltaMode = 0, ctrlKey = false) => wheelFactor({ deltaY, deltaMode, ctrlKey, metaKey: false })
  it('zooms in on scrolling up and out on scrolling down, by the same amount', () => {
    expect(at(-100)).toBeGreaterThan(1)
    expect(at(100)).toBeLessThan(1)
    expect(at(-100) * at(100)).toBeCloseTo(1, 10)
  })
  it('gives a mouse notch about 1.35 times, in Chrome (100 px) and Firefox (3 lines) alike', () => {
    expect(1 / at(100)).toBeCloseTo(1.35, 2)
    expect(1 / at(3, 1)).toBeCloseTo(1.35, 1)
  })
  it('keeps a gentle two-finger swipe gentle: 20 steps of 8 px zoom under 2 times', () => {
    const swipe = Array.from({ length: 20 }, () => at(-8)).reduce((a, b) => a * b, 1)
    expect(swipe).toBeGreaterThan(1.3)
    expect(swipe).toBeLessThan(2)
  })
  it('caps one huge step, so a flung wheel or momentum burst can’t jump the whole range', () => {
    expect(at(-5000)).toBeCloseTo(at(-120), 10)
    expect(at(-5000, 0, true)).toBeCloseTo(Math.exp(0.34), 10)
  })
})
