// P6: PRODUCTION build of one commit, from a temporary git worktree, into .portao/p5/p6-<rotulo>/ (gitignored; the P5 static
// server serves from .portao/p5). Both sides of the comparison are built by this same script.
//   node tests/desempenho/p6/preparar.mjs antes  <commit>
//   node tests/desempenho/p6/preparar.mjs depois <commit>
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BUILDS, RAIZ, git } from '../p5/base.mjs'

const [rotulo, ref] = process.argv.slice(2)
if (!['antes', 'depois'].includes(rotulo) || !ref) throw new Error('uso: preparar.mjs antes|depois <commit>')
const sha = git('rev-parse', '--verify', `${ref}^{commit}`)
if (sha.status !== 0) throw new Error(`commit não encontrado: ${ref}`)
const commit = sha.stdout.trim()

const WT = join(RAIZ, '.portao', 'p6-worktree')
const limpar = () => {
  rmSync(join(WT, 'node_modules'), { force: true })
  git('worktree', 'remove', '--force', WT)
  git('worktree', 'prune')
}
mkdirSync(BUILDS, { recursive: true })
limpar()
const add = git('worktree', 'add', '--detach', WT, commit)
if (add.status !== 0) throw new Error(add.stderr)
const saida = join(BUILDS, `p6-${rotulo}`)
try {
  symlinkSync(join(RAIZ, 'node_modules'), join(WT, 'node_modules'), 'junction')
  const r = spawnSync(process.execPath, [join(RAIZ, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', saida, '--emptyOutDir'], { cwd: WT, stdio: 'inherit' })
  if (r.status !== 0) throw new Error('o build falhou')
  writeFileSync(join(BUILDS, `p6-${rotulo}.commit`), commit + '\n')
  console.log(`build ${rotulo} (${commit.slice(0, 7)}) ok`)
} finally {
  limpar()
}
