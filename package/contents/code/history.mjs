// Runs on each computer and reads T3 Code's history without changing it. Prints
//   at: the time now
//   prompts: [thread, time, maker of the model, name of the model]
//   turns: [thread, start, end], one for each time an agent worked, without an end while it works
// Never prompts, titles, projects or the name of a model that T3 Code does not list.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

process.on('uncaughtException', error => { console.error(error.message); process.exit(1) })
const folder = `${process.env.T3CODE_HOME || process.env.HOME + '/.t3'}/userdata`
const now = Date.now(), before = days => new Date(now - days * 864e5).toISOString()
const print = answer => console.log(JSON.stringify({ at: now, ...answer }))
// the id of a thread can hold the name of a task
const scramble = thread => createHash('sha256').update(thread).digest('base64url').slice(0, 16)

const MAKER = { claudeAgent: 'claude', codex: 'codex', antigravity: 'gemini', cursor: 'cursor', opencode: 'opencode', kiro: 'kiro', muse: 'muse', pi: 'pi', fx: 'fx' }
const makerOf = (driver, model) => /claude/i.test(model) ? 'claude' : /gemini/i.test(model) ? 'gemini' : /gpt|codex/i.test(model) ? 'codex'
  : /grok/i.test(model) ? 'cursor' : /muse/i.test(model) ? 'muse' : MAKER[driver] ?? 'other'

// T3 Code's own list of models. The others get no name, because people share pictures of their desktop
// and a name can be private. Four tools have no public list, so their models go by the name of the tool.
const TOOL = { cursor: 'Grok Build', grok: 'Grok Build', kiro: 'Kiro', muse: 'Muse Code' }
const list = new Map()
try {
  const { manifest } = JSON.parse(readFileSync(`${folder}/model-manifest.json`, 'utf8'))
  for (const { slug, name, aliases = [] } of Object.values(manifest.providers).flatMap(p => p.models)) for (const id of [slug, ...aliases]) list.set(id, { slug, name })
} catch {}
const listed = id => {
  const plain = id.slice(id.lastIndexOf('/') + 1)
  return list.get(id) ?? list.get(plain) ?? list.get(plain.replace(/-\d{8}$/, '')) ?? list.get(plain.replace(/-(?:minimal|low|medium|high|xhigh|max)$/, ''))
}
const short = name => name.replace(/^Claude /, '').replace(/ \((?:Minimal|Low|Medium|High|Max)\)$/, '').replace(/^Gemini Neon$/, 'Gemini 4 Neon')
  .replace(/^(GPT-[\d.]+)((?:-[A-Z][a-z]+)+)$/, (_, version, rest) => version + rest.replaceAll('-', ' '))

if (existsSync(`${folder}/statev2.sqlite`)) {
  const db = new DatabaseSync(`${folder}/statev2.sqlite`, { readOnly: true })
  db.exec('PRAGMA query_only=1; PRAGMA busy_timeout=5000')

  // what T3 Code Wrapped counts as a prompt: typed by a person, not a command, an answer or a scheduled task
  const prompts = db.prepare(`
    SELECT m.thread_id thread, m.created_at at, COALESCE(r.provider, t.default_provider) driver, r.run_id run,
      json_extract(COALESCE(r.payload_json, t.payload_json), '$.modelSelection.model') model
    FROM orchestration_v2_projection_messages m
    JOIN orchestration_v2_projection_threads t ON t.thread_id = m.thread_id
    LEFT JOIN orchestration_v2_projection_runs r ON r.run_id = m.run_id
    WHERE m.role = 'user' AND m.created_at < ? AND m.message_id NOT LIKE 'async-answer:%'
      AND json_extract(m.payload_json, '$.createdBy') = 'user' AND json_extract(m.payload_json, '$.scheduledTaskId') IS NULL
      AND substr(ltrim(json_extract(m.payload_json, '$.text')), 1, 1) IS NOT '/'
      AND (json_extract(m.payload_json, '$.creationSource') IS NOT 'server' OR r.run_id IS NULL)
      AND NOT (r.run_id IS NULL AND (m.thread_id LIKE 'import:%' OR m.thread_id LIKE 'thread:import:%'))`).all(before(0))
    .map(({ thread, at, driver, run, model }) => {
      const known = listed(model ?? '')
      // without a run, T3 Code only knows the last model of the thread
      return [scramble(thread), Date.parse(at), makerOf(driver, known?.slug ?? model ?? ''), run && model ? known ? short(known.name) : TOOL[driver] : undefined]
    })

  // an open turn older than a day is a leftover of a crash
  const turns = db.prepare(`
    SELECT u.thread_id thread, u.started_at start, u.completed_at end FROM orchestration_v2_projection_provider_turns u
    JOIN orchestration_v2_projection_threads t ON t.thread_id = u.thread_id
    WHERE t.deleted_at IS NULL AND u.started_at < ?1
      AND (u.completed_at >= ?2 AND u.completed_at < ?1 OR u.completed_at IS NULL AND u.status = 'running' AND u.started_at >= ?3)`)
    .all(before(0), before(30), before(1)).map(({ thread, start, end }) => [scramble(thread), Date.parse(start), end && Date.parse(end)])
  db.close()
  print({ prompts, turns })
} else print({ prompts: [], turns: [] })
