// Counts the blind test again. The 120 permits and what the AI reader said about each one are in eval/blind-test.json.
// node scripts/blind-test.mjs            asks the city for these permits, runs the rules and prints the table
// node scripts/blind-test.mjs <file>     the same with a saved file of the city's rows
import { readFileSync } from 'node:fs';
import { judge, readPermit } from '../lib/permits.mjs';
const { labels } = JSON.parse(readFileSync(new URL('../eval/blind-test.json', import.meta.url), 'utf8')), ids = Object.keys(labels);
const rows = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8'))
  : await (await fetch(`https://data.cityofchicago.org/resource/ydr8-5enu.json?${new URLSearchParams({ $where: `permit_ in (${ids.map((i) => `'${i}'`).join(',')})`, $limit: '500' })}`)).json();
const table = { yes: { call: 0, look: 0, skip: 0 }, no: { call: 0, look: 0, skip: 0 }, unclear: { call: 0, look: 0, skip: 0 } }, differs = [];
for (const row of rows.filter((x) => labels[x.permit_])) { const id = row.permit_, now = judge(readPermit(row)).verdict; table[labels[id].reader][now]++; if (now !== labels[id].rules) differs.push(`${id}: ${labels[id].rules} on December 30, ${now} now`); }
console.log('Reader says      Call today  Have a look  Left out');
for (const [k, name] of [['yes', 'Worth a call'], ['no', 'Not worth it'], ['unclear', 'Cannot tell']]) console.log(name.padEnd(17) + String(table[k].call).padEnd(12) + String(table[k].look).padEnd(13) + table[k].skip);
console.log(`${rows.length} of ${ids.length} permits${differs.length ? `\nDifferent from the test: ${differs.join('; ')}` : ', all as in the test'}`);
