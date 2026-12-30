// Makes public/permits.json for the demo page out of the city's permits: no names of people or firms from the contact columns, no texts and addresses of homes.
// Usage: node scripts/page.mjs [file with the city's rows]. Without a file it asks the city.
import { readFileSync, writeFileSync } from 'node:fs';
import { judge, profile, readPermit } from '../lib/permits.mjs';
import { morning } from '../lib/morning.mjs';

const FROM = '2026-11-02', START = '2026-12-01', END = '2026-12-28';
const rows = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8'))
  : await (await fetch(`https://data.cityofchicago.org/resource/ydr8-5enu.json?${new URLSearchParams({ $where: `issue_date >= '${FROM}' and issue_date <= '${END}T23:59:59'`, $order: 'issue_date,permit_', $limit: '20000' })}`)).json();
const inTime = (r, from) => r.issue_date.slice(0, 10) >= from && r.issue_date.slice(0, 10) <= END;
const december = rows.filter((r) => inTime(r, START)), counts = {}, permits = [];
for (const p of december.map(readPermit)) {
  const j = judge(p), reason = j.why[0].replace(/ \(.*/, '');
  if (j.verdict === 'skip' && (/^(only|a permit for|private homes|a tent)/.test(reason) || !p.text)) { (counts[p.date] ??= {})[reason] = (counts[p.date][reason] ?? 0) + 1; continue; }
  const { builder, revises, homes, others, shared, ...rest } = p; // the builder's name stays in the workflow, the page only knows if there is one
  if (judge(p, { ...profile, minCost: 0 }).verdict === 'skip') delete rest.address; // not a lead, so nobody needs to know where it is
  permits.push(Object.fromEntries(Object.entries({ ...rest, revises, homes, others, shared, builder: builder ? 1 : null }).filter(([, v]) => v !== null && v !== '')));
}
// Only what the page needs to say "same floor as the permit of November 13".
const earlier = morning(rows.filter((r) => r.issue_date.slice(0, 10) < START), []), places = new Set(permits.map((p) => p.address));
const known = [...earlier.call, ...earlier.look].filter((l) => places.has(l.address) || permits.some((p) => p.revises === l.permit)).map(({ permit, date, address, floor, suite, why }) => ({ permit, date, address, floor, suite, why }));
writeFileSync(new URL('../public/permits.json', import.meta.url), JSON.stringify({ from: START, to: END, total: december.length, counts, permits, known }));
console.log(`${december.length} permits, ${permits.length} with text, ${known.length} earlier leads`);

// The page uses the same rules as the workflow.
const copies = { 'permits.js': 'permits.mjs', 'morning.js': 'morning.mjs' };
const copy = (name) => readFileSync(new URL(`../lib/${name}`, import.meta.url), 'utf8').replace("'./permits.mjs'", "'./permits.js?v=1'");
for (const [to, from] of Object.entries(copies)) writeFileSync(new URL(`../public/${to}`, import.meta.url), copy(from));
