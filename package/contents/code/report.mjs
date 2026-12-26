// Turns the histories of all computers into the numbers on the card, counted the way T3 Code Wrapped does.
const DAY = 864e5, zone = Intl.DateTimeFormat().resolvedOptions().timeZone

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

// Reads what history.mjs prints. Leaves out what cannot be right, such as a time after the history was read,
// and throws when it is no history at all, such as a damaged file.
export function parse(text) {
  const { at, prompts, turns } = JSON.parse(text)
  const word = value => typeof value === 'string', time = value => Number.isInteger(value) && value > 0
  if (!time(at)) throw Error('no history')
  const read = Math.min(at, Date.now()), past = value => time(value) && value <= read
  return {
    at: read,
    prompts: prompts.filter(p => Array.isArray(p) && word(p[0]) && past(p[1]) && word(p[2]) && word(p[3] ?? '')),
    turns: turns.filter(t => Array.isArray(t) && word(t[0]) && past(t[1]) && (t[2] === null || past(t[2]) && t[2] >= t[1])),
  }
}

// histories: as parse returns them, at least one with a prompt.
// missing: { host, why, last } for each computer that did not answer now, with its last history or null.
export function report(histories, missing, now) {
  const today = local(now).day

  // up to when a history tells what happened: this very moment, or the last answer of a computer that is silent
  const silent = new Set(missing.map(m => m.last)), until = history => silent.has(history) ? history.at : now + 1

  // when T3 Code's folder was copied to another computer, a thread is in both histories
  const sent = new Map(), turns = new Map()
  for (const history of histories) {
    for (const [thread, at, family, model] of history.prompts)
      if (!sent.get(`${thread} ${at}`)?.model) sent.set(`${thread} ${at}`, { thread, at, family, model })
    for (const [run, start, end] of history.turns) {
      const known = turns.get(run)
      // the computer that saw it end knows more, otherwise the one that was read last
      if (!known || known.end === null && (end !== null || until(history) > until(known.history))) turns.set(run, { start, end, history })
    }
  }

  // two prompts within 2 seconds are one that was sent twice
  const last = new Map(), prompts = []
  for (const p of [...sent.values()].sort((a, b) => a.at - b.at)) {
    const gap = p.at - (last.get(p.thread) ?? -Infinity)
    last.set(p.thread, p.at)
    if (gap >= 2000) prompts.push({ ...p, ...local(p.at) })
  }
  const named = prompts.filter(p => p.model), recent = prompts.filter(p => p.at >= now - 7 * DAY)
  const model = name => name ? { name, family: named.find(p => p.model === name).family } : null
  const [main] = count([...Map.groupBy(named, p => p.day).values()].map(list => count(list, p => p.model)[0][0]), name => name)

  // one bar for each of the last twelve weeks, or days in the first two weeks. A bar needs a few prompts to say something.
  const [start, length, enough] = dayNumber(today) - dayNumber(prompts[0].day) >= 14 ? [monday, 7, 8] : [day => day, 1, 3]
  const periods = Map.groupBy(prompts, p => start(p.day)), bars = Array.from({ length: 12 }, (_, i) => {
    const day = addDays(start(today), (i - 11) * length), list = periods.get(day) ?? []
    return { label: dayName(day), shares: list.length >= enough ? Object.fromEntries(count(list, p => p.family).map(([f, n]) => [f, n / list.length])) : null }
  })
  while (bars.length && !bars[0].shares) bars.shift()
  while (bars.length && !bars.at(-1).shares) bars.pop()

  // most agents at the same moment, for each of the last 30 days
  const steps = [...turns.values()].flatMap(({ start, end, history }) => [[start, 1], [end ?? until(history), -1]])
  const most = new Map(), first = addDays(today, -29), note = day => most.set(day, Math.max(most.get(day) ?? 0, running))
  let running = 0, reached = first
  for (const [at, step] of steps.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const { day } = local(at)
    for (; reached < day; reached = addDays(reached, 1)) note(reached) // some work through the night, or for days
    note(day)
    running += step
    note(day)
  }
  const peaks = Array.from({ length: 30 }, (_, i) => most.get(addDays(first, i)) ?? 0)
  // agents at work now. Unknown when a computer that is silent had some, or never answered.
  const open = [...turns.values()].filter(t => t.end === null)
  const working = silent.has(null) || open.some(t => silent.has(t.history)) ? null : open.length

  const hours = Array(24).fill(0)
  for (const p of prompts) hours[p.hour]++
  const perDay = new Map(count(prompts, p => p.day)), on = day => perDay.get(day) ?? 0

  return {
    updated: stamp(now), missing: missing.map(({ host, why, last }) => ({ host, why, since: last ? stamp(last.at) : null })),
    main: main ? { ...model(main[0]), days: main[1] } : null, week: model(count(recent.filter(p => p.model), p => p.model)[0]?.[0]),
    bars, peaks, peak: Math.max(...peaks), hours, busiest: hours.indexOf(Math.max(...hours)),
    prompts: prompts.length, thisWeek: recent.length, today: on(today), working,
    fortnight: Array.from({ length: 14 }, (_, i) => on(addDays(today, i - 13))),
    longest: count(prompts, p => p.thread)[0][1], days: [...perDay].map(([day, n]) => [dayNumber(day), n]).sort((a, b) => a[0] - b[0]), date: dayNumber(today),
  }
}
