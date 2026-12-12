import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCif, FETCH_TIMEOUT_MS } from './load'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('fetching an entry', () => {
  it('gives up on a server that never answers, in plain words, and tries afresh next time', async () => {
    vi.useFakeTimers()
    let calls = 0
    vi.stubGlobal('fetch', (_url: string, init: { signal: AbortSignal }) => {
      calls++
      return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('signal is aborted', 'AbortError'))))
    })
    const p = fetchCif('1hang')
    const caught = p.catch((e: Error) => e)
    await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS + 10)
    const err = await caught
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe(`rcsb.org didn’t answer within ${FETCH_TIMEOUT_MS / 1000} s.`)
    // the failure isn't kept: asking again asks the server again
    fetchCif('1hang').catch(() => {})
    expect(calls).toBe(2)
  })
  it('says a dropped connection in plain words', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
    await expect(fetchCif('1off')).rejects.toThrow('No answer from rcsb.org: check the connection.')
  })
  it('keeps the server’s answer when it says no', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 })))
    await expect(fetchCif('1bad')).rejects.toThrow('The RCSB PDB answered 404 for 1BAD.')
  })
})
