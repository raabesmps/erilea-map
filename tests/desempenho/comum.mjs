// Shared helpers of the performance diagnostics (medir-zoom.mjs, R10, and p5/). Measurement only, never part of the gate.

export const estat = (v) => {
  const a = [...v].sort((x, y) => x - y)
  const q = (p) => a[Math.min(a.length - 1, Math.floor(p * a.length))]
  return { n: a.length, mediana: +q(0.5).toFixed(2), p95: +q(0.95).toFixed(2), max: +a[a.length - 1].toFixed(2) }
}

/** Samples frame intervals (rAF) for `ms` after a zoom key press; returns the intervals in ms. */
export async function zoomMedido(page, tecla, ms = 1100) {
  const p = page.evaluate(
    (ms) =>
      new Promise((res) => {
        const dts = []
        let last = performance.now()
        const t0 = last
        const f = () => {
          const n = performance.now()
          dts.push(n - last)
          last = n
          if (n - t0 < ms) requestAnimationFrame(f)
          else res(dts.slice(1))
        }
        requestAnimationFrame(f)
      }),
    ms,
  )
  await page.keyboard.press(tecla)
  return p
}
