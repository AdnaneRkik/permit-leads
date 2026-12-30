import { judge, profile } from './permits.js?v=1';
import { before } from './morning.js?v=1';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const nice = (d, o = { month: 'long', day: 'numeric' }) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
const small = (t) => t.replace(/\b([A-Z])([A-Z']+)\b/g, (m, a, b) => (/^(N|S|E|W|LA|CTA)$/.test(m) ? m : a + b.toLowerCase())).replace(/\bLa (?=Salle)/i, 'La ').replace(/\bLA\b/, 'La');
const DOWNTOWN = [32, 28, 8];
let data, now, days = [];

const areasFor = (v) => (v === 'all' ? [] : v === 'out' ? [...Array(77)].map((_, i) => i + 1).filter((a) => !DOWNTOWN.includes(a)) : [Number(v)]);

// Plays all mornings with the wishes of the visitor, so "same floor as" is right on each of them.
function play() {
  const want = { ...profile, minCost: Number($('min').value), areas: areasFor($('area').value), more: $('more').value ? $('more').value.split(',') : [] };
  const known = [...data.known]; days = [];
  let from = data.from;
  for (let d = new Date(`${data.from}T12:00:00Z`); ; d = new Date(+d + 864e5)) {
    const day = d.toISOString().slice(0, 10), w = d.getUTCDay();
    if (day > '2026-12-29') break;
    if (day === data.from || w === 0 || w === 6) continue;
    const m = { day, call: [], look: [], skipped: [], counts: {} };
    for (const [date, c] of Object.entries(data.counts)) if (date >= from && date < day) for (const [why, n] of Object.entries(c)) m.counts[why] = (m.counts[why] ?? 0) + n;
    for (const p of data.permits) {
      if (p.date < from || p.date >= day) continue;
      const lead = { homes: null, others: null, shared: null, revises: null, floor: null, suite: null, size: null, ...p }, j = judge(lead, want);
      Object.assign(lead, j, { why: j.why.join('; ') });
      if (j.verdict === 'skip') { m.skipped.push(lead); continue; }
      lead.before = before(lead, known); known.push(lead); m[j.verdict].push(lead);
    }
    const best = (a, b) => b.points - a.points || b.cost - a.cost; m.call.sort(best); m.look.sort(best);
    m.read = m.call.length + m.look.length + m.skipped.length + Object.values(m.counts).reduce((a, b) => a + b, 0);
    days.push(m); from = day;
  }
}

function card(l) {
  const c = el('li', `job job--${l.verdict}`), top = el('div', 'job__top');
  top.append(el('b', '', `${small(l.address ?? 'Address left out')}${l.suite ? `, suite ${l.suite}` : l.floor ? `, floor ${l.floor}` : ''}`), el('span', 'pts', `${l.points} points`));
  c.append(top, el('p', 'job__why', l.why));
  if (l.before) c.append(el('p', 'job__before', l.before[0].toUpperCase() + l.before.slice(1)));
  c.append(el('p', 'job__builder', l.builder ? 'Builder: on the permit, name hidden in this demo' : 'Builder: not named on the permit yet'));
  const d = el('details'); d.append(el('summary', '', 'What the permit says'), el('p', '', l.text), el('p', 'muted', `Permit ${l.permit}, issued ${nice(l.date)}`)); c.append(d);
  return c;
}

function strip() {
  $('days').replaceChildren(...days.map((m) => {
    const b = el('button', 'day'); b.type = 'button'; b.setAttribute('aria-pressed', String(m.day === now)); b.setAttribute('aria-label', `${nice(m.day)}: ${m.call.length} to call`);
    b.append(el('span', '', nice(m.day, { weekday: 'short' })), el('b', '', nice(m.day, { day: 'numeric' })), el('i', m.call.length ? '' : 'none', String(m.call.length)));
    b.onclick = () => { now = m.day; strip(); show(); }; return b;
  }));
}

function show() {
  const m = days.find((x) => x.day === now), box = $('mail'), out = [];
  const head = el('div', 'mail__head'); head.append(el('span', 'muted', `To: office@brackwellfloors.example, ${nice(m.day)}, 6:30`), el('h3', '', m.call.length || m.look.length ? `${m.call.length} ${m.call.length === 1 ? 'job' : 'jobs'} to call today, ${m.look.length} to look at` : 'No new jobs today')); out.push(head);
  for (const [title, list] of [['Call today', m.call], ['Have a look', m.look]]) if (list.length) { const ul = el('ul', 'jobs'); ul.append(...list.map(card)); out.push(el('h4', '', title), ul); }
  if (!m.call.length && !m.look.length) out.push(el('p', '', m.read ? 'The city issued nothing for you since the last mail. The mail still comes, so you know the list is working.' : 'The city issued no permits since the last mail. The mail still comes, so you know the list is working.'));
  const gone = m.read - m.call.length - m.look.length;
  if (gone) {
    const d = el('details', 'gone'), ul = el('ul', 'plain'); d.append(el('summary', '', `${gone} of ${m.read} new permits left out, and why`));
    for (const [why, n] of Object.entries(m.counts).sort((a, b) => b[1] - a[1])) ul.append(el('li', '', `${n} × ${why}`));
    for (const s of m.skipped) { const li = el('li'); li.append(el('b', '', s.why), document.createTextNode(`: ${s.text.length > 170 ? `${s.text.slice(0, 170).trim()}...` : s.text}`)); ul.append(li); }
    d.append(ul); out.push(d);
  }
  box.replaceChildren(...out);
  const i = days.indexOf(m); $('prev').disabled = i === 0; $('next').disabled = i === days.length - 1;
}

const step = (n) => { now = days[days.findIndex((x) => x.day === now) + n].day; strip(); show(); };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('min').onchange = $('area').onchange = $('more').onchange = () => { play(); strip(); show(); };
try {
  data = await (await fetch('permits.json?v=1')).json(); now = '2026-12-17'; play(); strip(); show();
} catch { $('mail').textContent = 'The permits did not load. Please reload the page.'; }
