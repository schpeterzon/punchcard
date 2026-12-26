// node --test
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { after, test } from 'node:test'
import { makeHistory, rich } from './sample.mjs'

process.env.TZ = 'Europe/Berlin'
const { parse, report } = await import('../package/contents/code/report.mjs')
const code = `${import.meta.dirname}/../package/contents/code`, MINUTE = 6e4, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const root = mkdtempSync(`${tmpdir()}/punchcard-`)
after(() => rmSync(root, { recursive: true }))
const folder = name => { mkdirSync(`${root}/${name}`, { recursive: true }); return `${root}/${name}` }
const at = text => Date.parse(text)

// a history as history.mjs prints it
const history = (now, prompts, turns = []) => ({
  at: now, turns, prompts: prompts.map(([thread, at, model = 'Opus 5.5']) => [thread, at, model === 'Opus 5.5' ? 'claude' : 'codex', model]),
})

// an ssh that knows the computers in ./ssh and starts the command there, in the shell of its user, or gives the answer that is kept there
const bin = folder('bin')
writeFileSync(`${bin}/ssh`, `#!/bin/sh
while [ "$1" = -o ]; do shift 2; done
[ -d "${root}/ssh/$1" ] || { echo "ssh: connect to host $1: No route to host" >&2; exit 255; }
cd "${root}/ssh/$1" && if [ -f answer ]; then exec cat answer; fi; HOME="$PWD" exec "$LOGIN_SHELL" -c "$2"
`)
chmodSync(`${bin}/ssh`, 0o755)
let shell = 'sh'
const count = (home, ...hosts) => {
  const env = { HOME: home, TZ: process.env.TZ, PATH: `${bin}:${process.env.PATH}`, LOGIN_SHELL: shell }
  const { status, stdout, stderr } = spawnSync('sh', [`${code}/node.sh`, `${code}/count.mjs`, ...hosts], { env, encoding: 'utf8' })
  return { status, stderr: stderr.trim(), stdout, numbers: status === 0 ? JSON.parse(stdout) : null }
}

// draws a card and looks for anything that is not a number, a colour or inside the sheet
const card = new Function(`${readFileSync(`${code}/../ui/card.js`, 'utf8').replace('.pragma library', '')}; return { draw, HEAT, neverOpened }`)()
const met = (text, size) => ({ width: text.length * size * .56, left: size * .05, ascent: size * .73, descent: /[gjpqy,]/.test(text) ? size * .2 : 0 })
const draw = (numbers, where, tall = false, title = 'My coding agents', logos = {}) => {
  const drawn = card.draw({ ...numbers, logos }, title, met, tall), { rects, texts, marks, x, y, w, h } = drawn, width = t => met(t.s, t.size).width + t.track * t.s.length
  const inside = (left, top, right, bottom, what) => assert.ok(left >= x - 1 && top >= y - 1 && right <= x + w + 1 && bottom <= y + h + 1, `${where}: ${what} at ${[left, top, right, bottom]}`)
  for (const r of rects) inside(r.x, r.y, r.x + r.w, r.y + r.h, 'box')
  for (const t of texts) inside(t.x - width(t) * t.anchor, t.y - t.size * .73, t.x - width(t) * t.anchor + width(t), t.y, t.s)
  for (const m of marks) inside(m.x, m.y, m.x + m.m.w * m.scale, m.y + m.m.h * m.scale, 'logo')
  for (const { fill } of [...rects, ...texts, ...marks]) assert.match(String(fill), /^#([0-9a-f]{6}|[0-9a-f]{8})$/i, where)
  assert.ok(!texts.some(t => /undefined|NaN|null/.test(t.s)), where)
  const [updated, head] = texts
  assert.ok(head.s === title && head.x + width(head) < updated.x - width(updated), `${where}: the title runs into the time`)
  return drawn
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
  makeHistory(home, { turns: [...turns, ['task:PRIVATE label', at, null]], prompts: [...prompts, { thread: 'task:PRIVATE label', at, model: 'PRIVATE-server/PRIVATE-model', provider: 'opencode' }] })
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
  // one of them may not know the model
  const copies = [history(now, [['a', now - HOUR, null]]), history(now, [['a', now - HOUR]])]
  for (const both of [copies, copies.toReversed()]) assert.equal(report(both, [], now).main.name, 'Opus 5.5')
})

test('agents at once', () => {
  const now = at('2026-07-10T12:00Z'), turns = [['a', now - 5 * HOUR, now - 3 * HOUR], ['b', now - 4 * HOUR, now - 2 * HOUR], ['c', now - 2 * HOUR, now - HOUR]]
  const count = turns => report([history(now, [['a', now - 5 * HOUR]], turns)], [], now), r = count(turns)
  assert.deepEqual([r.peak, r.peaks.length, r.peaks.at(-1), r.working], [2, 30, 2, 0])
  // also on the days between start and end
  assert.deepEqual(count([['a', now - 50 * HOUR, now - 3 * HOUR]]).peaks.slice(-4), [0, 1, 1, 1])
  assert.deepEqual(count([['a', now - 40 * DAY, now - 3 * HOUR]]).peaks, Array(30).fill(1))
  assert.equal(count([['a', now - HOUR, now - MINUTE], ['b', now - HOUR, now - MINUTE]]).peak, 2)
})

test('an agent that is still working counts too', () => {
  const now = at('2026-07-10T12:00Z'), prompts = [['a', now - 5 * HOUR]], working = ['a', now - 4 * HOUR, null]
  const one = report([history(now, prompts, [working, ['b', now - 3 * HOUR, now - 2 * HOUR]])], [], now)
  assert.deepEqual([one.peak, one.working], [2, 1])
  // computers don't answer at exactly the same time, and an agent can start in between
  for (const start of [now - 1000, now]) {
    const two = report([history(now - 2000, prompts, [working]), history(now, prompts, [['b', start, null]])], [], now)
    assert.deepEqual([two.peak, two.working], [2, 2])
  }
  // the last word of a silent computer: it may have worked on, but nobody knows
  const last = history(now - 2 * DAY, prompts, [['a', now - 2 * DAY - HOUR, null]])
  assert.deepEqual(report([last, history(now, prompts)], [{ host: 'laptop', why: 'off', last }], now).peaks.slice(-4), [0, 1, 0, 0])
  const then = Date.now() - HOUR // two in one thread, from the same moment on
  makeHistory(folder('working'), { prompts: [{ thread: 'a', at: Date.now() - HOUR }], turns: [['a', then, null], ['a', then, null], ['b', Date.now() - 2000, null], ['crashed', Date.now() - 2 * DAY, null]] })
  assert.deepEqual([count(folder('working')).numbers.peak, count(folder('working')).numbers.working], [3, 3])
})

test('an agent that is in two histories counts once', () => {
  const now = at('2026-07-10T12:00Z'), copy = end => history(now, [['a', now - 5 * HOUR]], [['a', now - 4 * HOUR, end], ['b', now - 3 * HOUR, now - 2 * HOUR]])
  const both = (...ends) => { const r = report(ends.map(copy), [], now); return [r.peak, r.working] }
  assert.deepEqual(both(null, null), [2, 1])
  // it ended when one of them says so
  assert.deepEqual([both(null, now - 3.5 * HOUR), both(now - 3.5 * HOUR, null)], [[1, 0], [1, 0]])
  // two that started at the same moment stay two, in whatever order they come
  const two = [['a', now - HOUR, now - MINUTE], ['b', now - HOUR, null]], r = report([two, two.toReversed()].map(turns => history(now, [['a', now - HOUR]], turns)), [], now)
  assert.deepEqual([r.peak, r.working], [2, 1])
})

test('working is unknown while a computer that had agents at work is silent', () => {
  const now = at('2026-07-10T12:00Z'), busy = history(now, [['a', now - HOUR]], [['a', now - HOUR, null]]), idle = history(now, [['b', now - HOUR]])
  const working = last => report([busy], [{ host: 'laptop', why: 'off', last }], now).working
  assert.deepEqual([working(idle), working(busy), working(null)], [1, null, null])
  // a computer that answers knows about its copy, even if its clock is slow
  const slow = { ...busy, at: now - MINUTE }
  for (const both of [[slow, busy], [busy, slow]]) assert.equal(report(both, [{ host: 'laptop', why: 'off', last: busy }], now).working, 1)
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
  // after a long break nothing old stands there as if it were new
  const quiet = weeks => report([history(now, many(8, now - weeks * 7 * DAY))], [], now)
  assert.deepEqual([quiet(11).bars.map(b => b.label), quiet(12).bars], [['Apr 20'], []])
  const squares = weeks => draw(quiet(weeks), `${weeks} weeks`).rects.filter(r => card.HEAT.includes(r.fill)).length
  assert.deepEqual([squares(17), squares(18)], [1, 0])
})

test('whatever a history says, the card goes on', () => {
  const now = Date.now(), own = history(now, [1, 2, 3].map(i => ['a', now - 2 * DAY - i * MINUTE]), [['a', now - HOUR, now - MINUTE]])
  const file = { at: now - DAY, prompts: [['b', now - 2 * DAY, 'claude', 'Opus 5.5'], ['b', now - 3 * DAY, 'other', null]], turns: [['b', now - 2 * DAY, now - DAY], ['c', now - 2 * DAY, null]] }
  const junk = [null, true, -1, 0, .5, 1, 1e16, now + DAY, '', 'x', [], [[]], [null], {}, { 0: 'b', 1: now - 2 * DAY, 2: 'claude' }, { length: 1 }, { toString: 1 }]
  const places = value => [[], ...(value && typeof value === 'object' ? Object.keys(value).flatMap(key => places(value[key]).map(rest => [key, ...rest])) : [])]
  const put = (value, [key, ...rest], junk) => key === undefined ? junk : Object.assign(Array.isArray(value) ? [...value] : { ...value }, { [key]: put(value[key], rest, junk) })
  for (const place of places(file)) for (const value of junk) {
    let last = null
    try { last = parse(JSON.stringify(put(file, place, value))) } catch {}
    const r = report(last ? [own, last] : [own], [{ host: 'laptop', why: 'off', last }], now), where = `${place.join('.')}: ${JSON.stringify(value)}`
    assert.ok(r.prompts >= 3 && r.prompts <= 5 && r.peak >= 1 && r.peak <= 2, where)
    draw(r, where)
  }
  assert.deepEqual(parse(JSON.stringify({ at: now, prompts: [], turns: [['a', now - HOUR, now - DAY], ['b', now - DAY, now - HOUR]] })).turns, [['b', now - DAY, now - HOUR]])
  assert.equal(report([history(now, [['a', 1]])], [], now).prompts, 1)
})

for (const host of ['me@laptop', 'this-computer']) test(`another computer is counted too, and its last numbers stay when it is off: ${host}`, () => {
  const home = folder(`desktop of ${host}`), laptop = folder(`ssh/${host}`), now = Date.now()
  makeHistory(home, { prompts: [{ thread: 'a', at: now - HOUR }] })
  makeHistory(laptop, { prompts: [{ thread: 'b', at: now - HOUR }, { thread: 'b', at: now - MINUTE }] })
  const first = count(home, host)
  assert.deepEqual([first.numbers.prompts, first.numbers.missing], [3, []])
  rmSync(laptop, { recursive: true })
  const { numbers } = count(home, host)
  assert.deepEqual([numbers.prompts, numbers.missing.length], [3, 1])
  assert.deepEqual([numbers.missing[0].host, numbers.missing[0].why], [host, `ssh: connect to host ${host}: No route to host`])
  assert.ok(numbers.missing[0].since)
  // T3 Code was installed again: the old prompts stay
  folder(`ssh/${host}`)
  assert.equal(count(home, host).numbers.prompts, 3)
  // a damaged file is as good as none and spoils nothing but its own computer
  rmSync(laptop, { recursive: true })
  const file = `${home}/.cache/punchcard/ssh-${encodeURIComponent(host)}.json`, saved = readFileSync(file, 'utf8')
  for (const damaged of ['', '{}', '\0'.repeat(200), saved.slice(0, -9), saved.slice(saved.indexOf('\n') + 1), saved.replace(/"at":\d+/, '"at":10000000000000000'), saved.replace(/\d(?=,"claude")/, d => (Number(d) + 1) % 10)]) {
    assert.notEqual(damaged, saved)
    writeFileSync(file, damaged)
    const { numbers } = count(home, host)
    assert.deepEqual([numbers.prompts, numbers.missing[0].since], [1, null], damaged)
  }
  // the clock was set back since: what is still to come does not count
  const text = JSON.stringify({ at: now + DAY, prompts: [['b', now - HOUR, 'claude'], ['b', now + HOUR, 'claude']], turns: [] })
  writeFileSync(file, `${createHash('sha256').update(text).digest('hex')}\n${text}`)
  assert.equal(count(home, host).numbers.prompts, 2)
})

test('whatever another computer answers, the card goes on', () => {
  const home = folder('listener'), now = Date.now(), host = folder('ssh/talker')
  makeHistory(home, { prompts: [{ thread: 'a', at: now - HOUR }] })
  const ask = answer => { writeFileSync(`${host}/answer`, answer); const { prompts, missing } = count(home, 'talker').numbers; return [prompts, missing[0]?.why] }
  for (const answer of ['', 'Welcome!', '[]', '{"at":1}', '{"prompts":[],"turns":[]}']) assert.deepEqual(ask(answer), [1, 'unreadable answer'], answer)
  // its clock is ahead, and its login prints something first
  const ahead = now + HOUR, prompts = [['b', now - HOUR, 'claude'], ['b', ahead, 'claude']]
  assert.deepEqual(ask(`Welcome!\n${JSON.stringify({ at: ahead, prompts, turns: [] })}\n`), [2, undefined])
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
  const now = at('2026-07-10T12:00Z'), home = folder('many')
  makeHistory(home, rich())
  const logo = { x: 0, y: 0, w: 20, h: 10, d: 'M0 0H20V10Z' }, one = report([history(now, [['a', now]])], [], now)
  const cards = {
    one, many: count(home).numbers, 'no model': { ...one, main: null, week: null }, 'new maker': { ...one, main: { name: 'Someone new', family: 'someone', days: 3 } },
    silent: { ...one, missing: [{ host: 'me@a-computer-with-a-long-name', since: 'Dec 26, 10:59 AM' }] }, 'two silent': { ...one, missing: [{ host: 'a' }, { host: 'b' }] },
    'every tool': { ...one, bars: [{ label: 'Jul 10', shares: Object.fromEntries(['claude', 'codex', 'gemini', 'cursor', 'opencode', 'kiro', 'muse', 'pi', 'fx', 'other'].map(f => [f, .1])) }] },
  }
  for (const [name, numbers] of Object.entries(cards)) for (const tall of [false, true])
    for (const [title, logos] of [['My coding agents', {}], ['Everything my coding agents did', { title: logo, claude: logo }]]) {
      const where = `${name}, ${tall ? 'tall' : 'wide'}`
      assert.equal(draw(numbers, where, tall, title, logos).marks.length > 0, title !== 'My coding agents', where)
    }
})

test('only the size of a card that was never opened is forgotten', () => {
  for (const [w, h] of [[525, 375], [560, 400], [770, 550], [1120, 800]]) assert.equal(card.neverOpened(w, h), true, `${w} x ${h}`)
  for (const [w, h] of [[0, 0], [undefined, undefined], [960, 534], [960, 535], [560, 312], [700, 420], [487, 271], [478, 267]]) assert.equal(card.neverOpened(w, h), false, `${w} x ${h}`)
})

test('the settings have a place for everything KDE hands them', () => {
  const read = file => readFileSync(`${code}/../${file}`, 'utf8'), settings = read('ui/Settings.qml')
  const names = [...read('config/main.xml').matchAll(/<entry name="(\w+)"/g)].map(m => m[1])
  assert.ok(names.includes('title') && names.includes('popupWidth'))
  for (const name of names) for (const place of [`cfg_${name}`, `cfg_${name}Default`]) assert.match(settings, new RegExp(`property \\w+ ${place}\\b`), place)
})
