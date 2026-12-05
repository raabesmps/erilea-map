// Adarlan P2.4 (sepia on the C2 geometry, side-by-side sheets, complementary families, E1-E5 diagnostics): renders the study sheets.
// Not part of the gate (it produces images for visual review). Output: docs/biomas/adarlan/p2/p2-4/.
//   node tests/adarlan/pranchas-p24.mjs
// The dev server is started through scripts/servidor-guardado.mjs (it dies with this script).
import { chromium } from '@playwright/test'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createConnection } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SAIDA = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p2', 'p2-4')
const PORTA = 5198
mkdirSync(SAIDA, { recursive: true })

let servidor
function limpar() {
  if (!servidor?.pid) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(servidor.pid), '/T', '/F'], { stdio: 'ignore' })
  else servidor.kill('SIGKILL')
}
process.on('exit', limpar)
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130))

const aberta = (porta) =>
  new Promise((r) => {
    const c = createConnection({ port: porta, host: 'localhost' })
    c.once('connect', () => (c.destroy(), r(true)))
    c.once('error', () => r(false))
  })

if (await aberta(PORTA)) throw new Error(`porta ${PORTA} ocupada`)
servidor = spawn(process.execPath, [join(RAIZ, 'scripts', 'servidor-guardado.mjs'), String(PORTA), String(process.pid)], { cwd: RAIZ, stdio: 'ignore' })
for (let i = 0; i < 180 && !(await aberta(PORTA)); i++) await new Promise((r) => setTimeout(r, 500))

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  page.on('console', (m) => m.type() === 'error' && console.error('[pÃ¡gina]', m.text()))
  await page.goto(`http://localhost:${PORTA}/tests/navegador/pagina.html`)
  const t0 = Date.now()
  const r = await page.evaluate(async () => {
    const m = await import('/tests/adarlan/pranchas-p24-pagina.ts')
    return m.gerar()
  })
  for (const [nome, dataUrl] of Object.entries(r.imagens)) {
    writeFileSync(join(SAIDA, nome), Buffer.from(dataUrl.split(',')[1], 'base64'))
    console.log('gravado', nome)
  }
  writeFileSync(join(SAIDA, 'custo-por-glifo.json'), JSON.stringify(r.custos, null, 1) + String.fromCharCode(10))
  writeFileSync(join(SAIDA, 'cenarios-sinteticos.json'), JSON.stringify(r.cenarios, null, 1) + String.fromCharCode(10))
} finally {
  await browser.close()
  // the guarded server child keeps the event loop alive; exiting runs `limpar` (kills the server tree)
  process.exit(process.exitCode ?? 0)
}

