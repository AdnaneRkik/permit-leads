// One morning: is the city's data complete, which leads are new, and what does the mail say.
import { judge, profile, readPermit } from './permits.js?v=1';

const NEEDED = ['permit_', 'issue_date', 'permit_type', 'street_name', 'community_area', 'reported_cost', 'work_description'];
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const day = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const safe = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// An empty mail must mean "nothing new", never "something broke". So the data is checked first.
export function check(rows, today, limit = 5000) {
  if (!Array.isArray(rows)) return 'The city did not send a list of permits.';
  if (!rows.length) return 'The city sent no permits at all for the last days.';
  if (rows.length >= limit) return `The city sent ${limit} permits, which is the most this workflow asks for. Some may be missing.`;
  const missing = NEEDED.filter((f) => rows.filter((r) => r[f] === undefined).length > rows.length / 2);
  if (missing.length) return `The city changed its table. Missing now: ${missing.join(', ')}.`;
  const newest = rows.map((r) => String(r.issue_date).slice(0, 10)).sort().at(-1), age = days(newest, today);
  if (age > 5) return `The newest permit is from ${day(newest)}, ${age} days ago. The city's table seems to stand still.`;
  return null;
}

const floorOf = (p) => p.floor || (/^\d{3,5}$/.test(p.suite ?? '') ? String(Math.floor(Number(p.suite) / 100)) : null);

// What the company already knows about the same place. The lead is still shown, because a demolition is often followed by the job itself.
export function before(p, known) {
  if (p.revises) { const k = known.find((x) => x.permit === p.revises); return k ? `changes permit ${k.permit}, on your list since ${day(k.date)}` : `changes the earlier permit ${p.revises}`; }
  const here = known.filter((x) => x.address === p.address && x.permit !== p.permit), floor = floorOf(p);
  const same = here.filter((x) => (p.suite && x.suite ? x.suite === p.suite : floor === floorOf(x))).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!same) return null;
  return `same ${p.suite && same.suite ? 'suite' : floor ? 'floor' : 'address'} as permit ${same.permit} of ${day(same.date)}${/demolition/.test(same.why ?? '') ? ', which was the demolition' : ''}`;
}

// The wishes come from people, so a typing mistake must not quietly mean "the whole city".
export function wishes(w) {
  const list = (t) => (Array.isArray(t) ? t : String(t ?? '').split(/[,;]+/)).map((x) => String(x).trim()).filter(Boolean);
  const areas = list(w.areas).flatMap((x) => (/^[\d ]+$/.test(x) ? x.split(/ +/) : [x])), wrong = areas.filter((a) => !/^\d+$/.test(a) || Number(a) < 1 || Number(a) > 77);
  if (wrong.length) return { reason: `"${wrong[0]}" is not a Chicago area. In "What we want", write the numbers from 1 to 77 with commas, or leave it empty for the whole city.` };
  if (!(Number(w.minCost) >= 0)) return { reason: 'The minimum amount in "What we want" is not a number.' };
  return { want: { ...profile, ...w, minCost: Number(w.minCost), areas: areas.map(Number), more: list(w.more) } };
}

// known: the leads that were in an earlier mail.
export function morning(rows, known = [], want = profile) {
  const seen = new Set(known.map((k) => k.permit)), list = [...known], leads = [], skipped = {};
  let old = 0;
  for (const p of rows.map(readPermit).sort((a, b) => (a.date + a.permit < b.date + b.permit ? -1 : 1))) {
    if (seen.has(p.permit)) { old++; continue; }
    seen.add(p.permit);
    const j = judge(p, want);
    if (j.verdict === 'skip') { const why = j.why[0].replace(/ \(.*/, ''); skipped[why] = (skipped[why] ?? 0) + 1; continue; }
    const lead = { ...p, ...j, why: j.why.join('; '), before: before(p, list) };
    leads.push(lead); list.push(lead);
  }
  const best = (a, b) => b.points - a.points || b.cost - a.cost;
  return { read: rows.length, old, call: leads.filter((l) => l.verdict === 'call').sort(best), look: leads.filter((l) => l.verdict === 'look').sort(best), skipped };
}

// What is remembered after the mail has gone out.
export const remember = (m) => [...m.call, ...m.look].map(({ permit, date, address, floor, suite, verdict, points, why }) => ({ permit, date, address, floor: floor ?? '', suite: suite ?? '', verdict, points, why }));

const place = (l) => [l.address, l.suite ? `suite ${l.suite}` : l.floor ? `floor ${l.floor}` : ''].filter(Boolean).join(', ');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function mail(m, today, want = profile) {
  const { call, look } = m, gone = Object.values(m.skipped).reduce((a, b) => a + b, 0);
  const subject = call.length || look.length ? `${plural(call.length, 'job', 'jobs')} to call today, ${look.length} to look at (${day(today)})` : `No new jobs today (${day(today)})`;
  const card = (l) => `<tr><td style="padding:14px 0;border-top:1px solid #DBE3EF"><b style="font-size:16px">${safe(place(l))}</b> <span style="color:#5F7188">${l.points} points</span><br><span style="color:#3E5570">${safe(l.why)}</span>${l.before ? `<br><b style="color:#46688A">${safe(l.before[0].toUpperCase() + l.before.slice(1))}</b>` : ''}<br><span style="font-size:13px;color:#5F7188">${safe(l.text.length > 240 ? `${l.text.slice(0, 240).trim()}...` : l.text)}</span><br><span style="font-size:13px">${want.builders === false ? '' : `Builder: ${safe(l.builder ?? 'not named yet')}. `}Permit ${safe(l.permit)}, ${day(l.date)}</span></td></tr>`;
  const part = (title, list) => (list.length ? `<h2 style="font-size:18px;margin:26px 0 8px">${title}</h2><table style="border-collapse:collapse;width:100%">${list.map(card).join('')}</table>` : '');
  const reasons = Object.entries(m.skipped).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, n]) => `${n} ${w.replace(/^only /, '').replace(/^a permit for /, '')}`).join(', ');
  const html = `<div style="font:15px/1.5 Helvetica,Arial,sans-serif;color:#0D2137;max-width:640px"><p style="margin:0">Good morning ${safe(want.company)},</p>${part('Call today', call)}${part('Have a look', look)}${call.length || look.length ? '' : '<p>The city issued nothing for you since the last mail.</p>'}<p style="margin:26px 0 0;color:#5F7188;font-size:13px">Read ${m.read} permits of the last days: ${m.old} were in an earlier mail, ${gone} are not for you${reasons ? ` (${safe(reasons)}${Object.keys(m.skipped).length > 5 ? ' and others' : ''})` : ''}.<br>Data: City of Chicago, changed for this mail. The city does not promise that it is complete or correct.</p></div>`;
  return { subject, html };
}

// sent: the morning mail itself went out before something broke.
export const trouble = (reason, today, sent = false) => (sent ? { subject: `Some jobs will come twice (${day(today)})`, html: `<div style="font:15px/1.5 Helvetica,Arial,sans-serif;color:#0D2137;max-width:640px"><p><b>This morning's list is fine, but it was not saved.</b></p><p>${safe(reason)}</p><p>The same jobs will be in the next mail again.</p></div>` } : { subject: `Permit list did not run (${day(today)})`, html: `<div style="font:15px/1.5 Helvetica,Arial,sans-serif;color:#0D2137;max-width:640px"><p><b>There is no list this morning.</b></p><p>${safe(reason)}</p><p>The next good run goes back to the last list, so the jobs of today come then.</p></div>` });
