// Text measuring for the layout. The engine takes a measure function, so it runs in the browser (canvas metrics)
// and in tests (a fixed estimate), and gives the same layout for the same widths.

export type Measure = (text: string, font: string) => number

export const SANS = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",Arial,sans-serif'
export const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace'

/** Canvas metrics, cached per font and text. */
export function canvasMeasure(): Measure {
  const ctx = document.createElement('canvas').getContext('2d')
  const cache = new Map<string, number>()
  return (text, font) => {
    const key = font + '\u0000' + text
    let w = cache.get(key)
    if (w === undefined) {
      if (ctx) {
        ctx.font = font
        w = ctx.measureText(text).width
      } else w = estimateMeasure(text, font)
      cache.set(key, w)
    }
    return w
  }
}

/** An estimate from the font size: 0.6 em per character in mono, 0.53 em in the sans. Used in tests. */
export const estimateMeasure: Measure = (text, font) => {
  const px = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 13)
  const mono = font.includes('monospace')
  return [...text].length * px * (mono ? 0.6 : 0.53)
}
