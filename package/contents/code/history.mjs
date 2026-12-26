// Runs on each computer and reads T3 Code's history without changing it.
// Prints times, thread ids and model names. Never titles, projects or anything you wrote.
import { existsSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

process.on('uncaughtException', error => { console.error(error.message); process.exit(1) })
const folder = `${process.env.T3CODE_HOME || process.env.HOME + '/.t3'}/userdata`
const now = new Date().toISOString(), before = days => new Date(Date.parse(now) - days * 864e5).toISOString()
const print = answer => console.log(JSON.stringify({ at: now, prompts: [], turns: [], working: 0, names: {}, ...answer }))

if (existsSync(`${folder}/statev2.sqlite`)) {
  const db = new DatabaseSync(`${folder}/statev2.sqlite`, { readOnly: true })
  db.exec('PRAGMA query_only=1; PRAGMA busy_timeout=5000')

  // what T3 Code Wrapped counts as a prompt: typed by a person, not a command, an answer or a scheduled task
  const prompts = db.prepare(`
    SELECT m.message_id id, m.thread_id thread, m.created_at at, json_extract(m.payload_json, '$.creationSource') source,
      substr(ltrim(json_extract(m.payload_json, '$.text')), 1, 1) first, r.run_id run,
      COALESCE(r.provider, t.default_provider) driver, json_extract(COALESCE(r.payload_json, t.payload_json), '$.modelSelection.model') model
    FROM orchestration_v2_projection_messages m
    JOIN orchestration_v2_projection_threads t ON t.thread_id = m.thread_id
    LEFT JOIN orchestration_v2_projection_runs r ON r.run_id = m.run_id
    WHERE m.role = 'user' AND m.created_at < ?
      AND json_extract(m.payload_json, '$.createdBy') = 'user' AND json_extract(m.payload_json, '$.scheduledTaskId') IS NULL
      AND NOT (r.run_id IS NULL AND (m.thread_id LIKE 'import:%' OR m.thread_id LIKE 'thread:import:%'))`).all(now)
    .filter(m => m.first !== '/' && !m.id.startsWith('async-answer:') && (m.source !== 'server' || m.run === null))
    .map(m => ({ t: m.thread, at: Date.parse(m.at), d: m.driver, m: m.model ?? '', run: m.run !== null }))

  const turns = db.prepare(`
    SELECT u.thread_id t, u.started_at a, u.completed_at b FROM orchestration_v2_projection_provider_turns u
    JOIN orchestration_v2_projection_threads t ON t.thread_id = u.thread_id
    WHERE t.deleted_at IS NULL AND u.started_at IS NOT NULL AND u.completed_at >= ? AND u.completed_at < ?`)
    .all(before(30), now).map(u => [u.t, Date.parse(u.a), Date.parse(u.b)])

  // an open turn older than a day is a leftover of a crash
  const { working } = db.prepare(`
    SELECT count(*) working FROM orchestration_v2_projection_provider_turns u
    JOIN orchestration_v2_projection_threads t ON t.thread_id = u.thread_id
    WHERE t.deleted_at IS NULL AND u.status = 'running' AND u.completed_at IS NULL AND u.started_at >= ?`).get(before(1))
  db.close()

  // T3 Code's own list of models. Without it the card shows their technical names.
  const list = new Map()
  try {
    const { manifest } = JSON.parse(readFileSync(`${folder}/model-manifest.json`, 'utf8'))
    for (const { slug, name, aliases = [] } of Object.values(manifest.providers).flatMap(p => p.models)) for (const id of [slug, ...aliases]) list.set(id, name)
  } catch {}
  const listed = id => {
    const plain = id.slice(id.lastIndexOf('/') + 1).replace(/\[.*\]$/, '')
    return list.get(id) ?? list.get(plain) ?? list.get(plain.replace(/-\d{8}$/, '')) ?? list.get(plain.replace(/-(?:minimal|low|medium|high|xhigh|max)$/, '')) ?? id
  }
  const short = name => name.replace(/^Claude /, '').replace(/ \((?:Minimal|Low|Medium|High|Max)\)$/, '').replace(/^Gemini Neon$/, 'Gemini 4 Neon')
    .replace(/^(GPT-[\d.]+)((?:-[A-Z][a-z]+)+)$/, (_, version, rest) => version + rest.replaceAll('-', ' '))

  print({ prompts, turns, working, names: Object.fromEntries([...new Set(prompts.map(p => p.m))].map(id => [id, short(listed(id))])) })
} else print({})
