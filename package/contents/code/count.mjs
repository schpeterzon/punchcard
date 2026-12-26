// count.mjs [OTHER COMPUTER...] : prints the card's numbers as JSON.
// A computer that does not answer keeps its last known history, so the totals never drop.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { report } from './report.mjs'

process.on('uncaughtException', error => { console.error(error.message); process.exit(1) })
const script = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const quote = text => `'${text.replaceAll("'", `'\\''`)}'`
const cache = `${process.env.XDG_CACHE_HOME || process.env.HOME + '/.cache'}/punchcard`
const config = `${process.env.XDG_CONFIG_HOME || process.env.HOME + '/.config'}/punchcard`

const read = host => new Promise((done, fail) => {
  const [program, ...args] = host
    ? ['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=5', '-o', 'ClearAllForwardings=yes', host, `sh -c ${quote(script('node.sh'))} sh --input-type=module -`]
    : [process.execPath, '--no-warnings', '--input-type=module', '-']
  const child = spawn(program, args, { timeout: 30000 }), out = [], err = []
  const lastLine = parts => String(Buffer.concat(parts)).trim().split('\n').pop()
  child.stdout.on('data', part => out.push(part))
  child.stderr.on('data', part => err.push(part))
  child.stdin.on('error', () => {})
  child.on('error', fail)
  child.on('close', code => {
    if (code !== 0) return fail(Error(lastLine(err) || 'no answer'))
    try { done(JSON.parse(lastLine(out))) } catch { fail(Error('unreadable answer')) }
  })
  child.stdin.end(script('history.mjs'))
})

const histories = [], missing = []
await Promise.all(['', ...new Set(process.argv.slice(2))].map(async host => {
  const file = `${cache}/${(host || 'this-computer').replace(/[^\w.@-]/g, '_')}.json`
  let old = null, answer = null, why
  try { old = JSON.parse(readFileSync(file)) } catch {}
  try { answer = await read(host) } catch (error) { why = error.message }
  // an empty history never replaces one with prompts
  if (answer && (answer.prompts.length || !old?.prompts.length)) {
    histories.push(answer)
    try {
      mkdirSync(cache, { recursive: true, mode: 0o700 })
      writeFileSync(`${file}.${process.pid}`, JSON.stringify(answer), { mode: 0o600 })
      renameSync(`${file}.${process.pid}`, file)
    } catch {}
    return
  }
  if (old) histories.push(old)
  missing.push({ host: host || 'this computer', at: old?.at, working: old?.working, why: why ?? 'its T3 Code history is gone' })
}))
if (!histories.some(h => h.prompts.length)) throw Error(missing.map(m => `${m.host}: ${m.why}`).join('\n') || 'No prompts in T3 Code yet')

let logos = {}
try { logos = JSON.parse(readFileSync(`${config}/logos.json`)) } catch {}
console.log(JSON.stringify({ ...report(histories, missing), logos }))
