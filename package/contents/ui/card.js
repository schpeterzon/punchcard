.pragma library
// draw(numbers, title, met, tall, light) lists what to paint, on a 1600 x 900 sheet (900 x 1548 when tall).
// light: the background behind the title is light.
// met(text, size, weight) measures a text: { width, left, ascent, descent }.
// The layout follows the share card of T3 Code Wrapped (MIT licence, see licenses/T3-Code.txt).
const NAME = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini', cursor: 'Grok Build', opencode: 'OpenCode', kiro: 'Kiro', muse: 'Muse Code', pi: 'Pi', fx: 'fx', other: 'Other' }
const COLOR = { claude: '#F08A5D', codex: '#F4EFE6', gemini: '#6EA0FF', cursor: '#5CD6C0', opencode: '#F2C14E', kiro: '#B48CFF', muse: '#FF8DB8', pi: '#A5D86E', fx: '#7DD3FC', other: '#8A90A0' }
const ORDER = Object.keys(NAME), HEAT = ['#FFC98A', '#FB923C', '#DC4A0B', '#7C2408'], GAP = 14
const hourName = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
const thousands = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',')
const words = (n, word, rest = '') => word + (n === 1 ? '' : 's') + rest

// CompactApplet.qml uses 35 by 25 label icons before it has the full card.
// Kirigami rounds font heights from 16 through 63 to just four icon sizes.
// A user can also choose these exact dimensions. Plasma stores no distinction.
const isPlaceholder = (w, h) => {
  const icon = w / 35
  if (!Number.isInteger(icon) || icon <= 0 || h !== icon * 25) return false
  return icon < 16 || icon >= 64 || [16, 22, 32, 48].includes(icon)
}

// Qt writes see-through colours as #AARRGGBB
const see = (hex, part) => '#' + Math.round(part * 255).toString(16).padStart(2, '0') + hex.slice(1)

function draw(r, title, met, tall, light) {
  const rects = [], texts = [], marks = []
  const W = tall ? 900 : 1600, H = tall ? 1548 : 900, pad = tall ? 18 : 16, rad = tall ? 30 : 20, l = tall ? 38 : 34
  const wid = (t, size, w, k) => met(t, size, w).width + k * size * t.length
  const fit = (t, size, w, k, max) => { const a = wid(t, size, w, k); return a <= max ? size : Math.max(10, Math.floor(size * max / a)) }
  const rect = (x, y, w, h, rr, fill) => rects.push({ x, y, w, h, r: Math.min(rr, w / 2, h / 2), fill })
  const tile = (b, fill) => rect(b.x, b.y, b.w, b.h, rad, fill)
  const text = (x, y, s, size, w, fill, track = 0, anchor = 0) => texts.push({ x, y, s, size, w, fill, track: track * size, anchor })
  const label = (x, y, s, size, w, fill, max, track = -.025) => { const z = fit(s, size, w, track, max); text(x - met(s, z, w).left, y, s, z, w, fill, track); return z }
  const mark = (m, x, y, scale, fill) => marks.push({ x, y, scale, m, fill })
  const logo = (m, x, y, size, fill) => { const a = size / Math.max(m.w, m.h); mark(m, x + (size - m.w * a) / 2, y + (size - m.h * a) / 2, a, fill) }

  // header
  const head = tall ? 92 : 72, g = tall ? 45 : 36, base = pad + (head - g) / 2 - 7 + g, T = r.logos.title, tx = pad + 8 + (T ? g * (T.w / T.h + .3) : 0), ink = light ? '#111214' : '#F4EFE6'
  const [lost] = r.missing, when = r.missing.length > 1 ? `${r.missing.length} computers did not answer`
    : lost ? `${lost.host} ${lost.since ? `last answered ${lost.since}` : 'never answered'}` : `Updated ${r.updated}`
  const ts = fit(when, tall ? 32 : 30, 600, -.025, W * .55), space = W - pad - 8 - wid(when, ts, 600, -.025) - 40 - tx
  text(W - pad - 8, base, when, ts, 600, lost ? (light ? '#B81D0C' : '#FFC98A') : see(ink, .72), -.025, 1)
  if (T) mark(T, pad + 8, base - g, g / T.h, ink)
  if (title) text(tx, base, title, fit(title, g / .727, 600, -.045, space), 600, ink, -.045)

  // main model and the shares per week or day
  const C = tall ? { x: pad, y: pad + head, w: W - pad * 2, h: 600 } : { x: pad, y: pad + head, w: 790, h: H - pad * 2 - head }
  tile(C, '#191D29')
  const w = C.w - l * 2, E = r.main?.name ?? 'Unlisted', fam = ORDER.includes(r.main?.family) ? r.main.family : 'other', M0 = r.logos[fam], k = fit(E, tall ? 150 : 148, 700, -.05, w), off = z => M0 ? z * .92 : 0
  const j = Math.min(k, Math.floor(k * w / (wid(E, k, 700, -.05) + off(k)))), M = met(E, j, 700), N = C.y + l + 60 + M.ascent, P = Math.max(M.descent, j * .13)
  label(C.x + l, C.y + l + 24, 'My main model', 30, 600, see('#F4EFE6', .72), w)
  if (M0) logo(M0, C.x + l, N - j * .745, j * .76, COLOR[fam])
  label(C.x + l + off(j), N, E, j, 700, COLOR[fam], w - off(j), -.05)
  if (r.main) label(C.x + l, N + P + 46, `for ${r.main.days} ${words(r.main.days, 'day')}` + (r.week && r.week.name !== E ? ` (this week: ${r.week.name})` : ''), 34, 600, '#F4EFE6', w)
  let t = C.x + l, I = N + P + 88
  for (const f of ORDER.filter(f => r.bars.some(x => (x.shares?.[f] ?? 0) >= .01))) {
    const wide = 35 + wid(NAME[f], 25, 600, -.02)
    if (t + wide > C.x + l + w) { t = C.x + l; I += 38 }
    if (r.logos[f]) logo(r.logos[f], t, I - 1, 26, COLOR[f]); else rect(t + 2, I + 1, 22, 22, 6, COLOR[f])
    text(t + 35, I + 21, NAME[f], 25, 600, see('#F4EFE6', .86), -.02); t += wide + 30
  }
  const L = C.y + C.h - l - 34, full = L - (I + 44), step = (w + 8) / Math.max(7, r.bars.length), every = Math.ceil((tall ? 100 : 76) / step)
  r.bars.forEach((bar, s) => {
    const x = C.x + l + s * step; let y = L
    for (const f of ORDER) { const q = (bar.shares?.[f] ?? 0) * full; if (q < 1) continue; y -= q; rect(x, y + 2, step - 8, Math.max(1, q - 4), 7, COLOR[f]) }
    if (s % every === 0) text(x + (step - 8) / 2, L + 34, bar.label, tall ? 25 : 22, 600, see('#F4EFE6', .66), -.01, .5)
  })
  if (!r.bars.length) label(C.x + l, L, 'Bars appear here after a few more prompts', 25, 600, see('#F4EFE6', .66), w)

  // the four rows on the right, below when tall
  const z = tall ? { x: pad, y: C.y + C.h + GAP, w: C.w, h: H - pad - C.y - C.h - GAP } : { x: C.x + C.w + GAP, y: C.y, w: W - pad * 2 - C.w - GAP, h: C.h }
  const V = (z.h - GAP * 3) / 4, row = e => z.y + e * (V + GAP), U = (z.w - GAP) / 2, small = tall ? 23 : 21
  const stat = (e, fill, value, about, c1, c2) => {
    tile(e, fill); const o = e.w - l * 2, s = fit(value, Math.min(128, e.h * .62), 700, -.05, o), c = met('0', s, 700).ascent, u = met(value, s, 700).descent, p = Math.max(48, u + 40), h = e.y + (e.h - c - p - 4) / 2 + c
    label(e.x + l, h, value, s, 700, c1, o, -.05); label(e.x + l, h + p, about, 32, 600, c2, o); return h + p
  }
  const side = (e, value, about, c1, c2, max) => {
    const s = fit(value, 104, 700, -.05, max), a = met('0', s, 700).ascent, o = e.y + (V - a - 48) / 2 + a
    label(e.x + l, o, value, s, 700, c1, max, -.05); return { line: o + 46, size: label(e.x + l, o + 46, about, 30, 600, c2, max), s }
  }

  const blue = { x: z.x, y: row(0), w: z.w, h: V }, n = z.w * .32, cx = z.x + l + n + 34, cw = z.x + z.w - l - cx
  const by = stat(blue, '#153CC6', String(r.peak), words(r.peak, 'agent', ' at once'), '#FFFFFF', see('#FFFFFF', .86)), bf = by - 30, bh = bf - (blue.y + 26), bc = (cw + 4) / r.peaks.length
  r.peaks.forEach((x, i) => { const h = Math.max(5, x / Math.max(1, r.peak) * bh); rect(cx + i * bc, bf - h, bc - 4, h, 4, x && x === r.peak ? '#DDFB4B' : see('#FFFFFF', .42)) })
  text(cx, by, 'most per day, last 30 days', small, 600, see('#FFFFFF', .8), -.015)
  if (r.working) text(blue.x + blue.w - l, by, `${r.working} now`, small, 600, '#DDFB4B', -.015, 1)

  const lime = { x: z.x, y: row(1), w: z.w, h: V }; tile(lime, '#DDFB4B')
  const at = side(lime, hourName(r.busiest), 'my busiest hour', '#111214', see('#111214', .72), n), hc = (cw + 5) / 24, top = Math.max(...r.hours), hf = at.line - 30, hh = hf - (lime.y + 26)
  r.hours.forEach((q, i) => { const h = Math.max(5, q / top * hh); rect(cx + i * hc, hf - h, hc - 5, h, 4, i === r.busiest ? '#3D1BA8' : see('#111214', .82)) })
  for (const i of [0, 6, 12, 18]) text(cx + i * hc, at.line, hourName(i), small, 600, see('#111214', .72), -.015)

  const red = { x: z.x, y: row(2), w: U, h: V }, ry = stat(red, '#B81D0C', thousands(r.prompts), words(r.prompts, 'prompt'), '#FFF6EC', see('#FFF6EC', .88))
  if (r.thisWeek) text(red.x + red.w - l, ry, `+${thousands(r.thisWeek)} this week`, tall ? 26 : 23, 600, see('#FFF6EC', .88), 0, 1)
  stat({ x: z.x + U + GAP, y: row(2), w: U, h: V }, '#CFF3E1', thousands(r.longest), words(r.longest, 'prompt', ' in one thread'), '#04261C', see('#04261C', .76))

  // active days up to this week, one square per day, darker for busier days
  const J = { x: z.x, y: row(3), w: z.w, h: V }; tile(J, '#FFF3E2')
  const count = String(r.days.length), about = words(r.days.length, 'active day'), days = side(J, count, about, '#191412', see('#191412', .74), z.w * .26)
  const monday = d => d - (d + 3) % 7, sorted = r.days.map(d => d[1]).sort((a, b) => a - b), on = new Map(r.days)
  let first = monday(r.days[0][0]), cols = (monday(r.date) - first) / 7 + 1
  if (cols > 18) { first += (cols - 18) * 7; cols = 18 }
  const o = Math.max(wid(count, days.s, 700, -.05), wid(about, days.size, 600, -.025)), s0 = J.x + l + o + 40
  const c = Math.min((J.x + J.w - l - s0) / 18, (V - 52) / 7), dx = J.x + J.w - l - c * 18, dy = J.y + (V - c * 7) / 2
  for (let e = 0; e < 18 * 7; e++) {
    const v = on.get(first + e) ?? 0, rank = v ? sorted.filter(q => q <= v).length : 0
    rect(dx + Math.floor(e / 7) * c, dy + e % 7 * c, c * .84, c * .84, c * .2, rank ? HEAT[Math.min(3, Math.ceil(rank / sorted.length * 4) - 1)] : see('#191412', .08))
  }
  return { rects, texts, marks, x: pad, y: pad - 4, w: W - pad * 2, h: H - pad * 2 + 4 }
}
