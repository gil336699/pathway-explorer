import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CALLED_OFF, fetchCif, LIMITS } from './load'

const saved = { ...LIMITS }
beforeEach(() => {
  // short limits, real timers: the body arrives as a real stream
  LIMITS.headers = 60
  LIMITS.idle = 60
})
afterEach(() => {
  Object.assign(LIMITS, saved)
  vi.unstubAllGlobals()
})

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** a fetch that answers at once and sends `parts` with `gap` ms between them, stopping when its signal aborts */
function trickle(parts: string[], gap: number, log?: { calls: number; aborted: number }) {
  return (_url: string, init: { signal: AbortSignal }) => {
    if (log) log.calls++
    const enc = new TextEncoder()
    const body = new ReadableStream<Uint8Array>({
      async start(c) {
        init.signal.addEventListener('abort', () => {
          if (log) log.aborted++
          c.error(new DOMException('signal is aborted', 'AbortError'))
        })
        for (const p of parts) {
          await wait(gap)
          if (init.signal.aborted) return
          c.enqueue(enc.encode(p))
        }
        if (!init.signal.aborted) c.close()
      },
    })
    return Promise.resolve(new Response(body, { status: 200 }))
  }
}

describe('fetching an entry', () => {
  it('gives up on a server that never answers, in plain words, and tries afresh next time', async () => {
    let calls = 0
    vi.stubGlobal('fetch', (_url: string, init: { signal: AbortSignal }) => {
      calls++
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('signal is aborted', 'AbortError'))))
    })
    const err = await fetchCif('1hang').text.catch((e: Error) => e)
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe(`rcsb.org didn’t answer within ${LIMITS.headers / 1000} s.`)
    // the failure isn't kept: asking again asks the server again
    fetchCif('1hang').text.catch(() => {})
    expect(calls).toBe(2)
  })

  it('waits for a slow download that keeps arriving, however long it takes in all', async () => {
    // 6 parts 40 ms apart: 240 ms in all, four times the 60 ms limit, but never 60 ms without a byte
    vi.stubGlobal('fetch', trickle(['data_SLOW\n', 'a', 'b', 'c', 'd', 'e'], 40))
    await expect(fetchCif('1slo').text).resolves.toBe('data_SLOW\nabcde')
  })

  it('gives up on a download that stops arriving, and says so', async () => {
    vi.stubGlobal('fetch', trickle(['data_X\n', 'a'], 120))
    await expect(fetchCif('1stl').text).rejects.toThrow(`The download from rcsb.org stopped for ${LIMITS.idle / 1000} s.`)
  })

  it('shares one download between viewers, and calls it off when the last one leaves', async () => {
    const log = { calls: 0, aborted: 0 }
    vi.stubGlobal('fetch', trickle(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], 30, log))
    const a = fetchCif('1two')
    const b = fetchCif('1TWO')
    expect(log.calls).toBe(1)
    a.release()
    await wait(40)
    expect(log.aborted).toBe(0)
    b.release()
    await expect(b.text).rejects.toThrow(CALLED_OFF)
    expect(log.aborted).toBe(1)
    // a later viewer starts a new download
    fetchCif('1two').text.catch(() => {})
    expect(log.calls).toBe(2)
  })

  it('says a dropped connection in plain words', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(fetchCif('1off').text).rejects.toThrow('No answer from rcsb.org: check the connection.')
  })

  it('keeps the server’s answer when it says no', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 })))
    await expect(fetchCif('1bad').text).rejects.toThrow('The RCSB PDB answered 404 for 1BAD.')
  })
})
