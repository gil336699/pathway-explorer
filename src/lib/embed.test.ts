import { afterEach, describe, expect, it, vi } from 'vitest'
import { askCanExpand, askExpand, AWAY_MESSAGE, ENGAGED_MESSAGE, EXPAND_MESSAGE, fullPageUrl, HEIGHT_MESSAGE, HELLO_MESSAGE, onAway, postHeight, READY_MESSAGE, tellEngaged } from './embed'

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

describe('Explore, filling the screen from an embed', () => {
  // a frame whose parent collects messages, and a window that keeps its message listeners so we can answer
  function framed() {
    const sent: unknown[] = []
    const heard: ((e: unknown) => void)[] = []
    const parent = { postMessage: (m: unknown) => sent.push(m) }
    vi.stubGlobal('window', {
      parent,
      addEventListener: (t: string, f: (e: unknown) => void) => t === 'message' && heard.push(f),
      removeEventListener: (_t: string, f: (e: unknown) => void) => heard.splice(heard.indexOf(f), 1),
    })
    return { sent, parent, say: (source: unknown, data: unknown) => heard.forEach((f) => f({ source, data })), heard }
  }
  it('asks the page whether it can, and learns it can only from the page around it', () => {
    const f = framed()
    let can = 0
    const stop = askCanExpand(() => can++)
    expect(f.sent).toEqual([{ type: HELLO_MESSAGE }])
    f.say({}, { type: READY_MESSAGE, expand: true }) // another window: ignored
    f.say(f.parent, { type: READY_MESSAGE }) // the page, but not saying it can
    expect(can).toBe(0)
    f.say(f.parent, { type: READY_MESSAGE, expand: true })
    expect(can).toBe(1)
    stop()
    expect(f.heard).toHaveLength(0)
  })
  it('asks the page to fill the screen, and to put the frame back', () => {
    const f = framed()
    askExpand(true)
    askExpand(false)
    expect(f.sent).toEqual([{ type: EXPAND_MESSAGE, on: true }, { type: EXPAND_MESSAGE, on: false }])
  })
  it('says when the reader works in the drawing, and hears only the page say the pointer went away', () => {
    const f = framed()
    tellEngaged()
    expect(f.sent).toEqual([{ type: ENGAGED_MESSAGE }])
    let away = 0
    const stop = onAway(() => away++)
    f.say({}, { type: AWAY_MESSAGE }) // not the page around the frame
    expect(away).toBe(0)
    f.say(f.parent, { type: AWAY_MESSAGE })
    expect(away).toBe(1)
    stop()
    expect(f.heard).toHaveLength(0)
  })
  it('opens the explorer’s own tab without ?embed, marked so it can offer Done', () => {
    vi.stubGlobal('location', new URL('https://x.github.io/pathway-explorer/?embed=1#sel=MIF'))
    expect(fullPageUrl('#sel=AIF', true)).toBe('https://x.github.io/pathway-explorer/?back=1#sel=AIF')
    expect(fullPageUrl('#sel=AIF')).toBe('https://x.github.io/pathway-explorer/#sel=AIF')
  })
})
