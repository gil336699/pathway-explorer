import { afterEach, describe, expect, it, vi } from 'vitest'
import { HEIGHT_MESSAGE, postHeight } from './embed'

// a stand-in for the iframe's window: a parent that collects messages, and a ResizeObserver we can fire by hand
function fakeFrame(requestResize?: () => void) {
  const sent: unknown[] = []
  let fire = () => {}
  const parent = { postMessage: (m: unknown) => sent.push(m) }
  vi.stubGlobal('window', { parent, requestResize })
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) { fire = cb }
    observe() {}
    disconnect() {}
  })
  let h = 600
  const el = { getBoundingClientRect: () => ({ height: h }) } as unknown as HTMLElement
  return { sent, el, grow: (to: number) => { h = to; fire() } }
}

afterEach(() => vi.unstubAllGlobals())

describe('the embed height', () => {
  it('posts the height to the page around it, and again when it changes', () => {
    const f = fakeFrame()
    postHeight(f.el)
    f.grow(601) // under 2 px: not worth a message
    f.grow(900)
    expect(f.sent).toEqual([{ type: HEIGHT_MESSAGE, height: 600 }, { type: HEIGHT_MESSAGE, height: 900 }])
  })
  it('keeps going when the browser refuses requestResize (Chrome throws unless the host page opted in)', () => {
    const f = fakeFrame(() => { throw new DOMException('not allowed', 'NotAllowedError') })
    expect(() => postHeight(f.el)).not.toThrow()
    f.grow(900)
    expect(f.sent).toHaveLength(2)
  })
})
