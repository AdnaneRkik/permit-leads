import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judge, profile, readPermit } from '../lib/permits.mjs';
import { before, check, mail, morning, remember, trouble, wishes } from '../lib/morning.mjs';
import { build } from '../n8n/build.mjs';

// Made-up permits in the way the city writes them.
let n = 0;
const row = (work_description, more = {}) => ({ permit_: String(200000000 + ++n), issue_date: '2026-12-15T00:00:00.000', permit_type: 'PERMIT - RENOVATION/ALTERATION', street_number: '10', street_direction: 'N', street_name: 'SAMPLE ST', community_area: '32', reported_cost: '150000', work_description, ...more });
const verdict = (text, more, want) => judge(readPermit(row(text, more)), want).verdict;
const OFFICE = 'SELF-CERT 2019 CBRC: INTERIOR ALTERATIONS TO EXISTING 12TH FLOOR OFFICE SPACE. NEW PARTITIONS AND FINISHES.';

test('inside work in shops, offices and clinics is a call', () => {
  for (const t of [OFFICE, 'INTERIOR FIT-OUT FOR A NEW CLINIC ON THE GROUND FLOOR', 'TENANT BUILDOUT FOR A COFFEE SHOP', 'RENOVATION OF EXISTING LOBBY AND CORRIDORS IN A CONDO TOWER. NEW FLOORING.']) assert.equal(verdict(t), 'call', t);
});
test('homes, outside work and technical work are left out', () => {
  for (const t of ['INTERIOR REMODEL OF EXISTING SINGLE FAMILY RESIDENCE', 'REPLACE REAR WOOD PORCH', 'INSTALL NEW BOILER', 'REPLACE ELECTRICAL SERVICE FOR A 10 STORY CONDO BUILDING. NO CHANGE TO INDIVIDUAL RESIDENTIAL UNITS', 'ERECTION STARTS: 11/20/2026. TENT FOR A MUSEUM BENEFIT']) assert.equal(verdict(t), 'skip', t);
  assert.equal(verdict(OFFICE, { permit_type: 'PERMIT - SIGNS' }), 'skip');
  assert.equal(verdict(OFFICE, { permit_type: 'PERMIT – EXPRESS PERMIT PROGRAM', work_type: 'Reroofing' }), 'skip');
});
test('a shop below apartments is not a home', () => assert.notEqual(verdict('INTERIOR RENOVATION OF THE 1ST FLOOR TENANT SPACE FOR A DENTIST. DWELLING UNITS ABOVE.'), 'skip'));
test('the city counts the units: 0 homes and 1 other is not a home, 1 and 0 is', () => {
  const t = (a, b) => `SCOPE: NONSTRUCTURAL INTERIOR ALTERATION. NEW CEILINGS.LOCATIONS: ${a} RESIDENTIAL UNIT(S), ${b} NON-RESIDENTIAL UNIT(S)`;
  assert.notEqual(verdict(t(0, 1)), 'skip'); assert.equal(verdict(t(1, 0)), 'skip');
});
test('new buildings and demolition are for later, not for a call today', () => {
  assert.equal(verdict('FULL BUILDING PERMIT FOR A NEW RESTAURANT', { permit_type: 'PERMIT - NEW CONSTRUCTION', reported_cost: '9000000' }), 'look');
  assert.equal(verdict('INTERIOR DEMOLITION ONLY OF OFFICE SPACE', { reported_cost: '50000' }), 'look');
});
test('text between stars is only dropped when it is a remark of the city', () => {
  assert.match(readPermit(row(`***${OFFICE}***`)).text, /OFFICE/);
  assert.doesNotMatch(readPermit(row(`${OFFICE} **CERTIFIED CORRECTIONS SUBJECT TO FIELD INSPECTIONS**`)).text, /CERTIFIED/);
});
test('a permit without a description goes to a person', () => assert.equal(verdict(''), 'look'));
test('every verdict has a reason, whatever the city sends', () => {
  for (const r of [{}, { work_description: null }, { work_description: 'X', reported_cost: 'abc' }, row('$&*()[]\\'), { permit_type: 5, issue_date: 7 }]) { const j = judge(readPermit(r)); assert.ok(j.why.length && ['call', 'look', 'skip'].includes(j.verdict)); }
});
test('the wishes count: minimum amount and part of the city', () => {
  const t = 'INTERIOR ALTERATIONS TO EXISTING OFFICE SPACE';
  assert.equal(verdict(t), 'call'); assert.equal(verdict(t, {}, { ...profile, minCost: 250000 }), 'look');
  assert.equal(verdict(t, {}, { ...profile, areas: [8] }), 'skip'); assert.equal(verdict(t, {}, { ...profile, areas: [8, 32] }), 'call');
});

test('each lead comes once, also when the city sends it for ten days', () => {
  const rows = [row(OFFICE), row('REPLACE REAR WOOD PORCH')], first = morning(rows), known = remember(first), second = morning(rows, known);
  assert.equal(first.call.length, 1); assert.equal(second.call.length + second.look.length, 0); assert.equal(second.old, 1);
  assert.equal(morning([rows[0], rows[0]]).call.length, 1);
});
test('a second permit on the same floor is shown, with the first one named', () => {
  const demo = row('INTERIOR DEMOLITION ONLY OF OFFICE SPACE ON THE 12TH FLOOR', { issue_date: '2026-11-13T00:00:00.000', reported_cost: '50000' }), job = row(OFFICE), known = remember(morning([demo]));
  assert.equal(morning([job], known).call[0].before, `same floor as permit ${demo.permit_} of Nov 13, which was the demolition`);
  assert.equal(morning([demo, job]).call[0].before, `same floor as permit ${demo.permit_} of Nov 13, which was the demolition`);
});
test('another floor or another house is another job', () => {
  const known = remember(morning([row(OFFICE)]));
  assert.equal(before(readPermit(row(OFFICE.replace('12TH', '14TH'))), known), null);
  assert.equal(before(readPermit(row(OFFICE, { street_number: '12' })), known), null);
  assert.match(before(readPermit(row('OFFICE SUITE 1230 BUILDOUT')), known), /same floor/);
});
test('a change to an earlier permit names it', () => {
  const a = row(OFFICE), known = remember(morning([a]));
  assert.match(before(readPermit(row(`REVISION TO PERMIT #${a.permit_} FOR NEW OFFICE PARTITIONS`)), known), /on your list since Dec 15/);
  assert.match(before(readPermit(row('REVISION TO PERMIT #101058792 FOR NEW OFFICE PARTITIONS')), known), /changes the earlier permit 101058792/);
});

test('the notes are the same when the first permit was in an earlier mail', () => {
  const demo = row('INTERIOR DEMOLITION ONLY OF RETAIL SPACE'), job = row('INTERIOR BUILDOUT OF RETAIL SPACE'), suite = row('OFFICE SUITE 1230 BUILDOUT');
  assert.match(morning([demo, job]).call[0].before, /same address as permit \d+ of Dec 15, which was the demolition/);
  assert.match(morning([job], remember(morning([demo]))).call[0].before, /same address as permit \d+ of Dec 15, which was the demolition/);
  assert.match(morning([row(OFFICE)], remember(morning([suite]))).call[0].before, /same floor/);
});
test('found by the reviewer: fronts of buildings, catwalks, tearing out and apartment houses are no call', () => {
  assert.equal(verdict('EXTERIOR FACADE RENOVATIONS TO EXISTING MEDICAL OFFICE BUILDING'), 'skip'); assert.equal(verdict('EXTERIOR FACADE RENOVATIONS AND INTERIOR ALTERATIONS OF A MEDICAL OFFICE'), 'call');
  assert.ok(!judge(readPermit(row('NEW STEEL CATWALK WITH OPEN-GRATING FLOORING IN FACTORY'))).why.join().includes('flooring'));
  assert.equal(verdict('INTERIOR NON-STRUCTURAL DEMOLITION TO EXISTING 50-STORY OFFICE BUILDING', { reported_cost: '900000' }), 'look'); assert.equal(verdict('INTERIOR DEMOLITION ONLY OF 9,000 SQ FT OFFICE, PARTITIONS AND FINISHES', { reported_cost: '900000' }), 'look');
  assert.equal(verdict('INTERIOR REMODEL AT ALL UNITS OF 3 STORY RESID. BLDG.'), 'skip');
});
test('wishes with a typing mistake stop the run, they do not mean the whole city', () => {
  for (const areas of ['32, 8', '32;8', '32 8', ' 32 , 8 ', [32, 8]]) assert.deepEqual(wishes({ areas, minCost: 1 }).want.areas, [32, 8]);
  for (const areas of ['The Loop', '78', '0', '32, x']) assert.match(wishes({ areas, minCost: 1 }).reason, /not a Chicago area/);
  assert.deepEqual(wishes({ areas: '', minCost: 1 }).want.areas, []); assert.match(wishes({ areas: '', minCost: 'much' }).reason, /minimum amount/);
});
test('a word that counts more adds points and says so', () => {
  const p = readPermit(row('INTERIOR ALTERATIONS OF A CLINIC', { reported_cost: '30000' })), { want } = wishes({ minCost: 20000, more: 'clinic, medical' });
  assert.equal(judge(p).verdict, 'look'); assert.equal(judge(p, want).verdict, 'call'); assert.match(judge(p, want).why.join(), /clinic counts more for you/);
  assert.equal(verdict('REPLACE ROOF OF CLINIC', {}, want), 'skip'); assert.doesNotThrow(() => judge(p, wishes({ minCost: 1, more: 'a(b, *' }).want));
});

test('bad data is noticed before it becomes an empty list', () => {
  const good = [row(OFFICE), row(OFFICE)];
  assert.equal(check(good, '2026-12-16'), null);
  assert.match(check([], '2026-12-16'), /no permits/); assert.match(check({ error: true }, '2026-12-16'), /not send a list/); assert.match(check(good, '2026-12-28'), /stand still/);
  assert.match(check(good.map(({ reported_cost, ...r }) => r), '2026-12-16'), /reported_cost/); assert.match(check(good.map(({ work_description, ...r }) => r), '2026-12-16'), /work_description/); assert.match(check(good, '2026-12-16', 2), /may be missing/);
});
test('the mail: numbers, reasons, and nothing from the city runs as code', () => {
  const m = morning([row(`${OFFICE} <script>alert(1)</script> "A & B"`), row('REPLACE REAR WOOD PORCH')]), { subject, html } = mail(m, '2026-12-16');
  assert.equal(subject, '1 job to call today, 0 to look at (Dec 16)'); assert.ok(html.includes('&lt;script&gt;') && !html.includes('<script>')); assert.match(html, /1 are not for you|1 is not for you/);
  assert.equal(mail(morning([]), '2026-12-16').subject, 'No new jobs today (Dec 16)'); assert.match(trouble('The <b> reason', '2026-12-16').html, /The &lt;b&gt; reason/); assert.match(trouble('x', '2026-12-16', true).subject, /come twice/);
});
test('the builder is named in the mail, and can be left out', () => {
  const m = morning([row(OFFICE, { contact_1_type: 'OWNER', contact_1_name: 'A PERSON', contact_2_type: 'CONTRACTOR-GENERAL CONTRACTOR', contact_2_name: 'SAMPLE BUILDERS LLC' })]);
  assert.match(mail(m, '2026-12-16').html, /SAMPLE BUILDERS LLC/); assert.doesNotMatch(mail(m, '2026-12-16').html, /A PERSON/); assert.doesNotMatch(mail(m, '2026-12-16', { ...profile, builders: false }).html, /SAMPLE BUILDERS/);
});

test('the workflow in n8n/ and the page carry the same rules as lib/', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../n8n/permit-leads.json', import.meta.url))), JSON.parse(JSON.stringify(build())));
  for (const f of ['permits', 'morning']) assert.equal(readFileSync(new URL(`../public/${f}.js`, import.meta.url), 'utf8'), readFileSync(new URL(`../lib/${f}.mjs`, import.meta.url), 'utf8').replace("'./permits.mjs'", "'./permits.js?v=1'"));
});
test('the Code nodes run on their own', async () => {
  const w = build(), js = (name) => w.nodes.find((x) => x.name === name).parameters.jsCode, rows = [row(OFFICE)], AsyncFunction = (async () => {}).constructor; let change = {}, ran = [];
  const $ = (name) => ({ first: () => ({ json: name === 'What we want' ? { today: '2026-12-16', company: 'X', minCost: 20000, areas: '8, 32', builders: true, ...change } : { body: rows } }), all: () => [{ json: {} }], isExecuted: ran.includes(name) });
  const run = (name, input) => new AsyncFunction('$', '$input', '$now', js(name))($, { first: () => input[0], all: () => input }, { setZone: () => ({ toISODate: () => '2026-12-16' }) });
  assert.equal((await run('Check the data', [{ json: { body: rows } }]))[0].json.reason, null);
  const out = (await run('Read and judge', [{ json: {} }]))[0].json; assert.equal(out.leads.length, 1); assert.match(out.subject, /^1 job/);
  assert.match((await run('Write the warning', [{ json: { error: 'x' } }]))[0].json.html, /gave no permits.*x/); ran = ['Morning mail'];
  assert.match((await run('Write the warning', [{ json: { error: { message: 'full' } } }]))[0].json.html, /could not be written: full/); change = { areas: 'Loop' };
  assert.match((await run('Check the data', [{ json: { body: rows } }]))[0].json.reason, /Loop/);
});
test('nothing private is in the page data', () => {
  const d = JSON.parse(readFileSync(new URL('../public/permits.json', import.meta.url))), t = JSON.stringify(d);
  assert.doesNotMatch(t, /contact_|"builder":"|\S@\S+\.\w/); for (const p of d.permits) if (judge({ homes: null, others: null, shared: null, ...p }, { ...profile, minCost: 0 }).verdict === 'skip') assert.equal(p.address, undefined, p.permit);
  assert.equal(d.permits.length + Object.values(d.counts).flatMap((c) => Object.values(c)).reduce((a, b) => a + b, 0), d.total);
});
