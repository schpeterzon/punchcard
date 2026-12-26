// Turns the histories of all computers into the numbers on the card, counted the way T3 Code Wrapped does.
const DAY = 864e5, zone = Intl.DateTimeFormat().resolvedOptions().timeZone
const DRIVER = { claudeAgent: 'claude', codex: 'codex', antigravity: 'gemini', cursor: 'cursor', opencode: 'opencode', kiro: 'kiro', muse: 'muse', pi: 'pi', fx: 'fx' }
const familyOf = (driver, model) => /claude/i.test(model) ? 'claude' : /gemini/i.test(model) ? 'gemini' : /gpt|codex/i.test(model) ? 'codex'
  : /grok/i.test(model) ? 'cursor' : /muse/i.test(model) ? 'muse' : DRIVER[driver] ?? 'other'

const dayNumber = day => Date.parse(day) / DAY
const addDays = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10)
const monday = day => addDays(day, -((new Date(day).getUTCDay() + 6) % 7))
const dayName = day => new Date(day).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
const stamp = at => new Date(at).toLocaleString('en-US', { timeZone: zone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// a day starts at 6 AM, so a late night belongs to the evening before
const clock = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }), known = new Map()
function local(at) {
  const quarter = Math.floor(at / 9e5) // no time zone changes its hour in between
  if (!known.has(quarter)) {
    const { year, month, day, hour } = Object.fromEntries(clock.formatToParts(at).map(part => [part.type, part.value]))
    known.set(quarter, { hour: +hour, day: addDays(`${year}-${month}-${day}`, +hour < 6 ? -1 : 0) })
  }
  return known.get(quarter)
}

// [value, how often], most frequent first
function count(list, key) {
  const times = new Map()
  for (const item of list) times.set(key(item), (times.get(key(item)) ?? 0) + 1)
  return [...times].sort((a, b) => b[1] - a[1])
}

// histories: at least one with a prompt. missing: computers that did not answer this time.
export function report(histories, missing) {
  const now = Math.max(...histories.map(h => Date.parse(h.at))), today = local(now).day
  const names = Object.assign({}, ...histories.map(h => h.names))

  // a thread that moved to another computer is in both histories
  const seen = new Set(), sent = [], steps = []
  for (const { prompts, turns } of histories) {
    const own = new Set(), isNew = key => { own.add(key); return !seen.has(key) }
    for (const p of prompts) if (isNew(`p ${p.t} ${p.at}`)) sent.push(p)
    for (const [t, start, end] of turns) if (isNew(`t ${t} ${start} ${end}`)) steps.push([start, 1], [end, -1])
    for (const key of own) seen.add(key)
  }

  // two prompts within 2 seconds are one that was sent twice
  const last = new Map(), prompts = []
  for (const p of sent.sort((a, b) => a.at - b.at)) {
    const gap = p.at - (last.get(p.t) ?? 0)
    last.set(p.t, p.at)
    if (gap >= 2000) prompts.push({ ...p, ...local(p.at), family: familyOf(p.d, p.m), model: p.run && p.m ? names[p.m] ?? p.m : undefined })
  }
  const named = prompts.filter(p => p.model), recent = prompts.filter(p => p.at >= now - 7 * DAY)
  const model = name => name ? { name, family: named.find(p => p.model === name).family } : null
  const [main] = count([...Map.groupBy(named, p => p.day).values()].map(list => count(list, p => p.model)[0][0]), name => name)

  // one bar per week, or per day in the first two weeks. A bar needs a few prompts to say something.
  const from = prompts[0].day, to = prompts.at(-1).day
  const [start, length, enough] = dayNumber(to) - dayNumber(from) >= 14 ? [monday, 7, 8] : [day => day, 1, 3]
  const periods = Map.groupBy(prompts, p => start(p.day)), bars = []
  for (let day = start(from); day <= to; day = addDays(day, length)) {
    const list = periods.get(day) ?? []
    bars.push({ label: dayName(day), shares: list.length >= enough ? Object.fromEntries(count(list, p => p.family).map(([f, n]) => [f, n / list.length])) : null })
  }
  while (bars.length && !bars[0].shares) bars.shift()
  while (bars.length && !bars.at(-1).shares) bars.pop()

  // most agents at the same moment, per day
  let running = 0
  const most = {}
  for (const [at, step] of steps.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const { day } = local(at), was = running
    running += step
    most[day] = Math.max(most[day] ?? 0, was, running)
  }
  // unknown when a computer that is silent now had agents at work, or never answered
  const working = missing.every(m => m.working === 0) ? histories.reduce((n, h) => n + h.working, 0) : null
  const peaks = Array.from({ length: 30 }, (_, i) => most[addDays(today, i - 29)] ?? 0)
  peaks[29] = Math.max(peaks[29], working)

  const hours = Array(24).fill(0)
  for (const p of prompts) hours[p.hour]++
  const perDay = new Map(count(prompts, p => p.day)), on = day => perDay.get(day) ?? 0

  return {
    updated: stamp(now), missing: missing.map(m => ({ host: m.host, since: m.at ? stamp(m.at) : null, why: m.why })),
    main: main ? { ...model(main[0]), days: main[1] } : null, week: model(count(recent.filter(p => p.model), p => p.model)[0]?.[0]),
    bars: bars.slice(-12), peaks, peak: Math.max(...peaks), hours, busiest: hours.indexOf(Math.max(...hours)),
    prompts: prompts.length, thisWeek: recent.length, today: on(today), working,
    fortnight: Array.from({ length: 14 }, (_, i) => on(addDays(today, i - 13))),
    longest: count(prompts, p => p.t)[0][1], days: [...perDay].map(([day, n]) => [dayNumber(day), n]).sort((a, b) => a[0] - b[0]),
  }
}
