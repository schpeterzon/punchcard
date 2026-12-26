// Made-up T3 Code histories, for the tests and for the pictures in docs/.
// `node tests/sample.mjs FOLDER` fills FOLDER/.t3 with a history of eleven weeks.
import { mkdirSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const HOUR = 36e5, DAY = 24 * HOUR
export const MODELS = {
  'claude-opus-5-5': ['claudeAgent', 'Claude Opus 5.5'], 'claude-sonnet-5-6': ['claudeAgent', 'Claude Sonnet 5.6'],
  'gpt-6.3-astra': ['codex', 'GPT-6.3-Astra'], 'gemini-3.8-flash': ['antigravity', 'Gemini 3.8 Flash'],
}

// prompts: { thread, at, model, ...columns or payload fields to override }, turns: [thread, start, end or null]
export function makeHistory(home, { prompts = [], turns = [] }) {
  const folder = `${home}/.t3/userdata`, iso = at => at === null ? null : new Date(at).toISOString()
  mkdirSync(folder, { recursive: true })
  const db = new DatabaseSync(`${folder}/statev2.sqlite`)
  db.exec(`
    CREATE TABLE orchestration_v2_projection_threads (thread_id, default_provider, payload_json, deleted_at);
    CREATE TABLE orchestration_v2_projection_runs (run_id, provider, payload_json);
    CREATE TABLE orchestration_v2_projection_messages (message_id, thread_id, run_id, role, created_at, payload_json);
    CREATE TABLE orchestration_v2_projection_provider_turns (provider_turn_id, thread_id, started_at, completed_at, status);
    BEGIN`)
  const add = (table, row) => db.prepare(`INSERT INTO orchestration_v2_projection_${table} VALUES (${row.map(() => '?')})`).run(...row)
  for (const thread of new Set([...prompts.map(p => p.thread), ...turns.map(t => t[0])]))
    add('threads', [thread, 'codex', JSON.stringify({ title: 'PRIVATE title', modelSelection: { model: 'gpt-6.3-astra' } }), null])
  prompts.forEach(({ thread, at, model = 'claude-opus-5-5', provider = MODELS[model]?.[0], id = `message-${thread}-${at}`, run = `run ${id}`, role = 'user', ...payload }) => {
    if (run) add('runs', [run, provider, JSON.stringify({ modelSelection: { model } })])
    add('messages', [id, thread, run, role, iso(at), JSON.stringify({ createdBy: 'user', creationSource: 'web', text: 'PRIVATE text', ...payload })])
  })
  turns.forEach(([thread, start, end], i) => add('provider_turns', [`turn ${i} of ${thread}`, thread, iso(start), iso(end), end === null ? 'running' : 'completed']))
  db.exec('COMMIT')
  db.close()
  writeFileSync(`${folder}/model-manifest.json`, JSON.stringify({ manifest: { providers: { all: { models: Object.entries(MODELS).map(([slug, [, name]]) => ({ slug, name })) } } } }))
}

// always the same "random" numbers
export function rich(now = Date.now(), days = 77) {
  let seed = 7
  const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
  const prompts = [], turns = []
  for (let day = days; day >= 0; day--) {
    const date = new Date(now - day * DAY), weekend = [0, 6].includes(date.getDay()), age = 1 - day / days
    if (random() < (weekend ? .55 : .1)) continue
    for (let n = 3 + random() * (weekend ? 9 : 26) * (.4 + age); n > 0; n--) {
      const hour = 9 + (random() + random() + random()) * 5, at = date.setHours(0, 0, 0, 0) + hour * HOUR
      if (at > now) continue
      const pick = random(), model = pick < .07 ? 'gemini-3.8-flash' : pick < .52 - age * .3 ? 'gpt-6.3-astra' : age > .85 ? 'claude-sonnet-5-6' : 'claude-opus-5-5'
      const thread = `thread ${Math.floor(day / 3)}-${Math.floor(random() ** 2 * 5)}`
      prompts.push({ thread, at, model })
      turns.push([thread, at + 2000, Math.min(at + (.05 + random() ** 3 * 1.6) * HOUR, now - 1000)])
    }
  }
  prompts.push({ thread: 'thread now', at: now - 6e5, model: 'claude-sonnet-5-6' })
  turns.push(['thread now', now - 6e5, null], ['thread now', now - 3e5, null])
  return { prompts, turns }
}

if (process.argv[1] === import.meta.filename) makeHistory(process.argv[2], rich())
