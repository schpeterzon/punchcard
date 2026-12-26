// node --test
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { after, test } from 'node:test'
import { makeHistory, rich } from './sample.mjs'

process.env.TZ = 'Europe/Berlin'
const { report } = await import('../package/contents/code/report.mjs')
const code = `${import.meta.dirname}/../package/contents/code`, MINUTE = 6e4, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const root = mkdtempSync(`${tmpdir()}/punchcard-`)
after(() => rmSync(root, { recursive: true }))
const folder = name => { mkdirSync(`${root}/${name}`, { recursive: true }); return `${root}/${name}` }
const at = text => Date.parse(text)

// a history as history.mjs prints it
const history = (now, prompts, turns = []) => ({
  at: new Date(now).toISOString(), turns, prompts: prompts.map(([thread, at, model = 'Opus 5.5']) => [thread, at, model === 'Opus 5.5' ? 'claude' : 'codex', model]),
})

// an ssh that knows the computers in ./ssh and starts the command there, in the shell of its user
const bin = folder('bin')
writeFileSync(`${bin}/ssh`, `#!/bin/sh
while [ "$1" = -o ]; do shift 2; done
[ -d "${root}/ssh/$1" ] || { echo "ssh: connect to host $1: No route to host" >&2; exit 255; }
cd "${root}/ssh/$1" && HOME="$PWD" exec "$LOGIN_SHELL" -c "$2"
`)
chmodSync(`${bin}/ssh`, 0o755)
let shell = 'sh'
const count = (home, ...hosts) => {
  const env = { HOME: home, TZ: process.env.TZ, PATH: `${bin}:${process.env.PATH}`, LOGIN_SHELL: shell }
  const { status, stdout, stderr } = spawnSync('sh', [`${code}/node.sh`, `${code}/count.mjs`, ...hosts], { env, encoding: 'utf8' })
  return { status, stderr: stderr.trim(), stdout, numbers: status === 0 ? JSON.parse(stdout) : null }
}

test('only what a person typed counts as a prompt', () => {
  const home = folder('typed'), now = Date.now(), thread = 'a'
  makeHistory(home, { prompts: [
    { thread, at: now - 9 * MINUTE },
    { thread, at: now - 8 * MINUTE, text: ' /compact' },
    { thread, at: now - 7 * MINUTE, createdBy: 'agent' },
    { thread, at: now - 6 * MINUTE, scheduledTaskId: 'nightly' },
    { thread, at: now - 5 * MINUTE, id: 'async-answer:1' },
    { thread, at: now - 4 * MINUTE, creationSource: 'server' },
    { thread, at: now - 3 * MINUTE, role: 'assistant' },
    { thread: 'import:old', at: now - 2 * MINUTE, run: null },
    { thread, at: now + DAY },
    { thread: 'b', at: now - MINUTE, model: 'gpt-6.3-astra' },
    { thread: 'before runs were stored', at: now - MINUTE, creationSource: 'server', run: null },
  ] })
  const { numbers } = count(home)
  assert.equal(numbers.prompts, 3)
  assert.equal(numbers.longest, 1)
})

test('nothing private leaves the database', () => {
  const home = folder('private'), { prompts, turns } = rich(), at = Date.now() - 5 * MINUTE
  makeHistory(home, { turns, prompts: [...prompts, { thread: 'task:PRIVATE label', at, model: 'PRIVATE-server/PRIVATE-model', provider: 'opencode' }] })
  const { stdout } = spawnSync(process.execPath, [`${code}/history.mjs`], { env: { HOME: home }, encoding: 'utf8' })
  assert.ok(JSON.parse(stdout).prompts.length > 100)
  assert.doesNotMatch(stdout, /PRIVATE/)
})

test('a model that T3 Code does not list counts, but has no name', () => {
  const home = folder('unlisted'), now = Date.now(), some = (n, model, provider) => Array.from({ length: n }, (_, i) => ({ thread: model, at: now - (i + 1) * MINUTE, model, provider }))
  makeHistory(home, { prompts: [...some(5, 'home-server/llama', 'opencode'), ...some(3, 'claude-secret-9', 'claudeAgent')] })
  assert.deepEqual([count(home).numbers.prompts, count(home).numbers.main], [8, null])
  makeHistory(folder('listed'), { prompts: [...some(5, 'home-server/llama', 'opencode'), ...some(3, 'claude-opus-5-5-20261001', 'claudeAgent'), ...some(2, 'vendor/gpt-6.3-astra-high', 'codex')] })
  assert.deepEqual(count(folder('listed')).numbers.main, { name: 'Opus 5.5', family: 'claude', days: 1 })
  makeHistory(folder('tool'), { prompts: some(3, 'early-model', 'kiro') })
  assert.deepEqual(count(folder('tool')).numbers.main, { name: 'Kiro', family: 'kiro', days: 1 })
})

test('a day starts at 6 AM and hours are local', () => {
  const now = at('2026-07-10T12:00Z')
  // 5:59 AM and 6:00 AM in Berlin
  const r = report([history(now, [['a', at('2026-07-10T03:59Z')], ['a', at('2026-07-10T04:00Z')]])], [], now)
  assert.equal(r.days.length, 2)
  assert.equal(r.today, 1)
  assert.deepEqual([r.hours[5], r.hours[6]], [1, 1])
})

test('a prompt that was sent twice within 2 seconds counts once', () => {
  const now = at('2026-07-10T12:00Z')
  assert.equal(report([history(now, [['a', now - 5000], ['a', now - 3001], ['b', now - 3000], ['a', now - 1001]])], [], now).prompts, 3)
})

test('a thread that is on two computers counts once', () => {
  const now = at('2026-07-10T12:00Z'), shared = [['a', now - DAY], ['a', now - HOUR]], turns = [['a', now - HOUR, now - MINUTE]]
  const r = report([history(now, shared, turns), history(now, [...shared, ['b', now - MINUTE]], turns)], [], now)
  assert.deepEqual([r.prompts, r.longest, r.peak], [3, 2, 1])
})

test('agents at once', () => {
  const now = at('2026-07-10T12:00Z'), turns = [['a', now - 5 * HOUR, now - 3 * HOUR], ['b', now - 4 * HOUR, now - 2 * HOUR], ['c', now - 2 * HOUR, now - HOUR]]
  const r = report([history(now, [['a', now - 5 * HOUR]], turns)], [], now)
  assert.deepEqual([r.peak, r.peaks.length, r.peaks.at(-1), r.working], [2, 30, 2, 0])
})

test('an agent that is still working counts too', () => {
  const now = at('2026-07-10T12:00Z'), prompts = [['a', now - 5 * HOUR]], working = ['a', now - 4 * HOUR, null]
  const one = report([history(now, prompts, [working, ['b', now - 3 * HOUR, now - 2 * HOUR]])], [], now)
  assert.deepEqual([one.peak, one.working], [2, 1])
  // the last word of a silent computer: it may have worked on, but nobody knows
  const last = history(now - 2 * DAY, prompts, [['a', now - 2 * DAY - HOUR, null]])
  assert.deepEqual(report([last, history(now, prompts)], [{ host: 'laptop', why: 'off', last }], now).peaks.slice(-4), [0, 1, 0, 0])
  makeHistory(folder('working'), { prompts: [{ thread: 'a', at: Date.now() - HOUR }], turns: [['a', Date.now() - HOUR, null], ['b', Date.now() - 2000, null], ['crashed', Date.now() - 2 * DAY, null]] })
  assert.deepEqual([count(folder('working')).numbers.peak, count(folder('working')).numbers.working], [2, 2])
})

test('working is unknown while a computer that had agents at work is silent', () => {
  const now = at('2026-07-10T12:00Z'), busy = history(now, [['a', now - HOUR]], [['a', now - HOUR, null]]), idle = history(now, [['b', now - HOUR]])
  const working = last => report([busy], [{ host: 'laptop', why: 'off', last }], now).working
  assert.deepEqual([working(idle), working(busy), working(null)], [1, null, null])
})

test('old numbers are not from today', () => {
  const now = at('2026-07-20T12:00Z'), last = history(now - 10 * DAY, [['a', now - 10 * DAY - HOUR]])
  const r = report([last], [{ host: 'laptop', why: 'off', last }], now)
  assert.deepEqual([r.prompts, r.today, r.thisWeek, r.week, r.fortnight[3]], [1, 0, 0, null, 1])
  assert.deepEqual([r.updated, r.missing[0].since], ['Jul 20, 2:00 PM', 'Jul 10, 2:00 PM'])
})

test('bars are days at first and weeks later, without the ones that say little', () => {
  const now = at('2026-07-10T12:00Z'), many = (n, start) => Array.from({ length: n }, (_, i) => ['a', start + i * MINUTE, i % 4 ? 'Opus 5.5' : 'GPT-6.3 Astra'])
  const short = report([history(now, [...many(4, now - 5 * DAY), ...many(2, now - 3 * DAY), ...many(8, now - HOUR)])], [], now)
  assert.deepEqual(short.bars.map(b => b.label), ['Jul 5', 'Jul 6', 'Jul 7', 'Jul 8', 'Jul 9', 'Jul 10'])
  assert.deepEqual(short.bars.map(b => b.shares && b.shares.claude), [.75, null, null, null, null, .75])
  const long = report([history(now, [...many(7, now - 30 * DAY), ...many(8, now - 14 * DAY), ...many(12, now - HOUR)])], [], now)
  assert.deepEqual(long.bars.map(b => b.label), ['Jun 22', 'Jun 29', 'Jul 6'])
})

test('another computer is counted too, and its last numbers stay when it is off', () => {
  const home = folder('desktop'), laptop = folder('ssh/me@laptop'), now = Date.now()
  makeHistory(home, { prompts: [{ thread: 'a', at: now - HOUR }] })
  makeHistory(laptop, { prompts: [{ thread: 'b', at: now - HOUR }, { thread: 'b', at: now - MINUTE }] })
  const first = count(home, 'me@laptop')
  assert.deepEqual([first.numbers.prompts, first.numbers.missing], [3, []])
  rmSync(laptop, { recursive: true })
  const { numbers } = count(home, 'me@laptop')
  assert.equal(numbers.prompts, 3)
  assert.deepEqual([numbers.missing[0].host, numbers.missing[0].why], ['me@laptop', 'ssh: connect to host me@laptop: No route to host'])
  assert.ok(numbers.missing[0].since)
  // T3 Code was installed again: the old prompts stay
  folder('ssh/me@laptop')
  assert.equal(count(home, 'me@laptop').numbers.prompts, 3)
  // a damaged file spoils nothing but its own computer
  rmSync(`${root}/ssh/me@laptop`, { recursive: true })
  for (const damaged of ['{}', 'null', '[1]', '{"prompts":[],"turns":[]}', '{"at":"2026-07-10T12:00:00Z","prompts":[null]}', '{"at":"2026-07-']) {
    writeFileSync(`${home}/.cache/punchcard/me@laptop.json`, damaged)
    const { numbers } = count(home, 'me@laptop')
    assert.deepEqual([numbers.prompts, numbers.missing[0].since], [1, null], damaged)
  }
})

test('another computer is counted from every login shell', t => {
  makeHistory(folder('ssh/shells'), { prompts: [{ thread: 'a', at: Date.now() - HOUR }] })
  const found = ['bash', 'dash', 'zsh', 'ksh', 'fish', 'tcsh', 'nu'].filter(name => spawnSync(name, ['-c', 'echo']).status === 0)
  for (shell of found) assert.equal(count(folder(`screen ${shell}`), 'shells').numbers?.prompts, 1, shell)
  shell = 'sh'
  t.diagnostic(`tried ${found.join(', ')}`)
})

test('clear words when there is nothing to show', () => {
  const home = folder('empty')
  assert.deepEqual([count(home).status, count(home).stderr], [1, 'No prompts in T3 Code yet'])
  assert.equal(count(home, 'nobody').stderr, 'nobody: ssh: connect to host nobody: No route to host')
  makeHistory(folder('broken'), {})
  writeFileSync(`${root}/broken/.t3/userdata/statev2.sqlite`, 'not a database, but long enough to look at')
  assert.equal(count(`${root}/broken`).stderr, 'this computer: file is not a database')
})

test('T3 Code may run on the other computer only', () => {
  makeHistory(folder('ssh/server'), { prompts: [{ thread: 'a', at: Date.now() - HOUR }] })
  const { numbers } = count(folder('screen'), 'server')
  assert.deepEqual([numbers.prompts, numbers.missing], [1, []])
})

test('Node.js is found where version managers keep it', t => {
  const home = folder('nvm'), run = () => spawnSync('/bin/sh', [`${code}/node.sh`, '-e', 'console.log("found")'], { env: { HOME: home, PATH: '/nowhere' }, encoding: 'utf8' })
  if (['/opt/homebrew/bin/node', '/usr/local/bin/node'].some(existsSync)) return t.skip('this computer has Node.js in a fixed place')
  assert.equal(run().stderr.trim(), 'Node.js 22.16 or newer is needed and was not found')
  symlinkSync(process.execPath, `${folder('nvm/.nvm/versions/node/v24/bin')}/node`)
  assert.equal(run().stdout.trim(), 'found')
})

test('the card is drawn inside its sheet, from one prompt to many', () => {
  const file = readFileSync(`${code}/../ui/card.js`, 'utf8').replace('.pragma library', '')
  const { draw } = new Function(`${file}; return { draw }`)()
  const met = (text, size) => ({ width: text.length * size * .56, left: size * .05, ascent: size * .73, descent: /[gjpqy,]/.test(text) ? size * .2 : 0 })
  const now = at('2026-07-10T12:00Z'), home = folder('many')
  makeHistory(home, rich())
  const logo = { x: 0, y: 0, w: 20, h: 10, d: 'M0 0H20V10Z' }, one = report([history(now, [['a', now]])], [], now)
  const cards = {
    one, many: count(home).numbers, 'no model': { ...one, main: null, week: null },
    silent: { ...one, missing: [{ host: 'me@a-computer-with-a-long-name', since: 'Dec 26, 10:59 AM' }] }, 'two silent': { ...one, missing: [{ host: 'a' }, { host: 'b' }] },
    'every tool': { ...one, bars: [{ label: 'Jul 10', shares: Object.fromEntries(['claude', 'codex', 'gemini', 'cursor', 'opencode', 'kiro', 'muse', 'pi', 'fx', 'other'].map(f => [f, .1])) }] },
  }
  for (const [name, numbers] of Object.entries(cards)) for (const tall of [false, true])
    for (const [title, logos] of [['My coding agents', {}], ['Everything my coding agents did', { title: logo, claude: logo }]]) {
    const { rects, texts, marks, x, y, w, h } = draw({ ...numbers, logos }, title, met, tall), where = `${name}, ${tall ? 'tall' : 'wide'}`
    const inside = (left, top, right, bottom, what) => assert.ok(left >= x - 1 && top >= y - 1 && right <= x + w + 1 && bottom <= y + h + 1, `${where}: ${what} at ${[left, top, right, bottom]}`)
    for (const r of rects) inside(r.x, r.y, r.x + r.w, r.y + r.h, 'box')
    for (const t of texts) { const wide = met(t.s, t.size).width + t.track * t.s.length; inside(t.x - wide * t.anchor, t.y - t.size * .73, t.x - wide * t.anchor + wide, t.y, t.s) }
    const [updated, head] = texts, width = t => met(t.s, t.size).width + t.track * t.s.length
    assert.ok(head.s === title && head.x + width(head) < updated.x - width(updated), `${where}: the title runs into the time`)
    for (const m of marks) inside(m.x, m.y, m.x + m.m.w * m.scale, m.y + m.m.h * m.scale, 'logo')
    assert.equal(marks.length > 0, Object.keys(logos).length > 0, where)
    assert.ok(!texts.some(t => /undefined|NaN|null/.test(t.s)), where)
  }
})
