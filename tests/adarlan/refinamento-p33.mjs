// Adarlan P3.3 (refinement of D3): renders the evaluation sheets.
// Not part of the gate (it produces images for visual review). Output: docs/biomas/adarlan/p3/p3-3/.
//   node tests/adarlan/refinamento-p33.mjs   (run it from PowerShell)
// The dev server is started through scripts/servidor-guardado.mjs (it dies with this script).
import { chromium } from '@playwright/test'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createConnection } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SAIDA = join(RAIZ, 'docs', 'biomas', 'adarlan', 'p3', 'p3-3')
const PORTA = 5201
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
  page.on('console', (m) => m.type() === 'error' && console.error('[página]', m.text()))
  page.on('pageerror', (e) => console.error('[erro]', e.message))
  await page.goto(`http://localhost:${PORTA}/tests/navegador/pagina.html`)
  if (process.env.CALIBRAR) {
    console.log(JSON.stringify(await page.evaluate(async () => (await import('/tests/adarlan/refinamento-p33-pagina.ts')).calibrar()), null, 1))
    await browser.close()
    process.exit(0)
  }
  const r = await page.evaluate(async () => {
    const m = await import('/tests/adarlan/refinamento-p33-pagina.ts')
    return m.gerar()
  })
  for (const [nome, dataUrl] of Object.entries(r.imagens)) {
    writeFileSync(join(SAIDA, nome), Buffer.from(dataUrl.split(',')[1], 'base64'))
    console.log('gravado', nome)
  }
  writeFileSync(join(SAIDA, 'refinamento.json'), JSON.stringify(r.dados, null, 1) + '\n')
  // the observed default relief (both modes, seed 11): real data for the unit tests, which have no canvas
  writeFileSync(join(RAIZ, 'tests', 'fixtures', 'relevo-padrao-semente11.json'), JSON.stringify(r.relevoSemente11) + '\n')
} finally {
  await browser.close()
  process.exit(process.exitCode ?? 0)
}
