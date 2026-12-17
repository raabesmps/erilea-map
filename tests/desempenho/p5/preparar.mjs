// P5: the three PRODUCTION builds, all into .portao/p5/ (gitignored). Run from PowerShell:
//   node tests/desempenho/p5/preparar.mjs
//   normal = the current HEAD exactly as `npm run build` produces it (reference for every timing)
//   diag   = the same HEAD plus the diagnostic timers of instrumentacao.mjs (only for the decomposition)
//   ref    = the immutable Terrasen reference e34b710, built from a temporary git worktree
import { build } from 'vite'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { instrumentacaoP5 } from './instrumentacao.mjs'
import { BUILDS, RAIZ, REF, git } from './base.mjs'

const WT = join(RAIZ, '.portao', 'p5', 'worktree-ref')

mkdirSync(BUILDS, { recursive: true })
await build({ root: RAIZ, logLevel: 'warn', build: { outDir: join(BUILDS, 'normal'), emptyOutDir: true } })
console.log('build normal ok')
await build({ root: RAIZ, logLevel: 'warn', plugins: [instrumentacaoP5()], build: { outDir: join(BUILDS, 'diag'), emptyOutDir: true } })
console.log('build diag ok')

const limpar = () => {
  rmSync(join(WT, 'node_modules'), { force: true })
  git('worktree', 'remove', '--force', WT)
  git('worktree', 'prune')
}
limpar()
const add = git('worktree', 'add', '--detach', WT, REF)
if (add.status !== 0) throw new Error(add.stderr)
try {
  symlinkSync(join(RAIZ, 'node_modules'), join(WT, 'node_modules'), 'junction')
  const r = spawnSync(process.execPath, [join(RAIZ, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', join(BUILDS, 'ref'), '--emptyOutDir'], { cwd: WT, stdio: 'inherit' })
  if (r.status !== 0) throw new Error('build da referência falhou')
  console.log('build ref ok')
} finally {
  limpar()
}

const arquivos = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? arquivos(join(dir, n)) : [join(dir, n)]))
const resumo = {}
for (const b of ['normal', 'diag', 'ref'])
  resumo[b] = arquivos(join(BUILDS, b)).map((f) => ({ arquivo: f.slice(join(BUILDS, b).length + 1).replace(/\\/g, '/'), bytes: statSync(f).size, gzip: gzipSync(readFileSync(f)).length }))
writeFileSync(join(BUILDS, 'tamanhos.json'), JSON.stringify({ commit: git('rev-parse', 'HEAD').stdout.trim(), ref: REF, builds: resumo }, null, 1) + '\n')
console.log(JSON.stringify(resumo.normal))
