// Makes the n8n workflow. The Code nodes carry the same files that the tests check. Usage: node n8n/build.mjs [folder] [day to replay]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const file = (name) => readFileSync(new URL(`../lib/${name}`, import.meta.url), 'utf8').replace(/^import .*\n/gm, '').replace(/^export /gm, '').trim();
const LIB = `${file('permits.mjs')}\n\n${file('morning.mjs')}`;
const CITY = 'https://data.cityofchicago.org/resource/ydr8-5enu.json';
const COLUMNS = ['permit_', 'permit_type', 'work_type', 'issue_date', 'street_number', 'street_direction', 'street_name', 'community_area', 'reported_cost', 'work_description', ...[1, 2, 3, 4, 5, 6].flatMap((i) => [`contact_${i}_type`, `contact_${i}_name`])];

const node = (name, type, typeVersion, x, y, parameters, more = {}) => ({ id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters, ...more });
const code = (name, x, y, js, more) => node(name, 'code', 2, x, y, { jsCode: js }, more);
const note = (name, x, y, width, height, content, color = 7) => node(name, 'stickyNote', 1, x, y, { content, width, height, color });
const again = { retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 };
const LIST = { __rl: true, mode: 'name', value: 'Permit leads' };
const TODAY = "$('What we want').first().json.today";
// Asks for the last 10 days. After a longer break it goes back to the last list, so no job falls between two mails.
const SINCE = "[DateTime.fromISO($('What we want').first().json.today).minus({ days: 10 }).toISODate(), ...$('Leads we already know').all().map((i) => i.json.date).filter(Boolean).sort().slice(-1).map((d) => DateTime.fromISO(d).minus({ days: 3 }).toISODate())].sort()[0]";
const send = (name, x, y) => node(name, 'emailSend', 2.1, x, y, { fromEmail: "={{ $('What we want').isExecuted ? $('What we want').first().json.from : 'permits@brackwellfloors.example' }}", toEmail: "={{ $('What we want').isExecuted ? $('What we want').first().json.to : 'office@brackwellfloors.example' }}", subject: '={{ $json.subject }}', emailFormat: 'html', html: '={{ $json.html }}', options: { appendAttribution: false } }, { ...again, credentials: { smtp: { id: 'office-mail', name: 'Office mail' } } });

export function build(replay) {
  const fields = [['company', 'string', 'Brackwell Floors'], ['minCost', 'number', 20000], ['areas', 'string', ''], ['more', 'string', ''], ['builders', 'boolean', !replay], ['to', 'string', 'office@brackwellfloors.example'], ['from', 'string', 'permits@brackwellfloors.example'], ['today', 'string', replay ?? "={{ $now.setZone('America/Chicago').toISODate() }}"]];
  const nodes = [
    node('Weekdays at 6:30', 'scheduleTrigger', 1.2, 0, 0, { rule: { interval: [{ field: 'cronExpression', expression: '30 6 * * 1-5' }] } }),
    node('Run it now', 'manualTrigger', 1, 0, 200, {}),
    node('What we want', 'set', 3.4, 240, 100, { assignments: { assignments: fields.map(([name, type, value]) => ({ id: name, name, type, value })) }, options: {} }),
    node('Ask the city', 'httpRequest', 4.2, 960, 100, { url: CITY, sendQuery: true, queryParameters: { parameters: [
      { name: '$select', value: COLUMNS.join(',') },
      { name: '$where', value: `=issue_date >= '{{ ${SINCE} }}' and issue_date < '{{ $('What we want').first().json.today }}'` },
      { name: '$order', value: 'issue_date,permit_' }, { name: '$limit', value: '5000' }] }, options: { timeout: 60000, response: { response: { fullResponse: true } } } }, { ...again, onError: 'continueErrorOutput', executeOnce: true }),
    code('Check the data', 1200, 0, `${LIB}\n\nreturn [{ json: { reason: wishes($('What we want').first().json).reason ?? check($input.first().json.body, ${TODAY}) } }];`),
    node('Complete?', 'if', 2.2, 1440, 0, { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, combinator: 'and', conditions: [{ id: 'c1', leftValue: '={{ $json.reason }}', rightValue: '', operator: { type: 'string', operation: 'empty', singleValue: true } }] }, options: {} }),
    node('Lead list', 'dataTable', 1.1, 480, 100, { resource: 'table', operation: 'create', tableName: LIST.value, columns: { column: ['permit', 'date', 'address', 'floor', 'suite', 'verdict', 'points', 'why'].map((name) => ({ name, type: name === 'points' ? 'number' : 'string' })) }, options: { createIfNotExists: true } }),
    node('Leads we already know', 'dataTable', 1.1, 720, 100, { resource: 'row', operation: 'get', dataTableId: LIST, returnAll: true }, { alwaysOutputData: true, executeOnce: true }),
    code('Read and judge', 1680, -100, `${LIB}\n\nconst known = $('Leads we already know').all().map((i) => i.json).filter((k) => k.permit);\nconst { want } = wishes($('What we want').first().json);\nconst m = morning($('Ask the city').first().json.body, known, want);\nreturn [{ json: { ...mail(m, ${TODAY}, want), leads: remember(m) } }];`),
    send('Morning mail', 1920, -100),
    code('Leads in this mail', 2160, -100, "return $('Read and judge').first().json.leads.map((json) => ({ json }));"),
    node('Remember them', 'dataTable', 1.1, 2400, -100, { resource: 'row', operation: 'insert', dataTableId: LIST, columns: { mappingMode: 'autoMapInputData', value: null, matchingColumns: [], schema: [] }, options: {} }, { ...again, onError: 'continueErrorOutput' }),
    node('Something else broke', 'errorTrigger', 1, 1440, 420, {}),
    code('Write the warning', 1680, 200, `${LIB}

const j = $input.first().json, today = $now.setZone('America/Chicago').toISODate(), said = (e) => String(e?.message ?? e ?? 'no message').slice(0, 300);
const step = j.execution?.lastNodeExecuted, sent = $('Morning mail').isExecuted || ['Leads in this mail', 'Remember them'].includes(step);
const reason = j.reason ?? (j.execution ? \`The step "\${step}" stopped: \${said(j.execution.error)}\` : sent ? \`The lead list could not be written: \${said(j.error)}\` : \`The city's table gave no permits, also not at the third try. It said: \${said(j.error)}\`);
return [{ json: trouble(reason, today, sent) }];`),
    send('Tell the office', 1920, 200),
    note('Note 1', -40, -100, 860, 130, '### 1. Every weekday morning\nLooks up which jobs were already sent, then asks the City of Chicago for the permits since then. Change the wishes in "What we want".', 5),
    note('Note 2', 1640, -300, 960, 130, '### 2. Only new jobs, each with a reason\nThe list is written after the mail went out. If the mail fails, the same jobs come again tomorrow.', 4),
    note('Note 3', 1640, 380, 560, 130, '### 3. No silence when something breaks\nThe office gets a mail with the reason instead of an empty list.', 3),
  ];
  const connections = {};
  for (const [from, to, out = 0] of [['Weekdays at 6:30', 'What we want'], ['Run it now', 'What we want'], ['What we want', 'Lead list'], ['Lead list', 'Leads we already know'], ['Leads we already know', 'Ask the city'], ['Ask the city', 'Check the data'], ['Ask the city', 'Write the warning', 1],
    ['Check the data', 'Complete?'], ['Complete?', 'Read and judge'], ['Complete?', 'Write the warning', 1], ['Read and judge', 'Morning mail'], ['Morning mail', 'Leads in this mail'], ['Leads in this mail', 'Remember them'], ['Remember them', 'Write the warning', 1], ['Something else broke', 'Write the warning'], ['Write the warning', 'Tell the office']]) {
    const c = ((connections[from] ??= {}).main ??= []); while (c.length <= out) c.push([]); c[out].push({ node: to, type: 'main', index: 0 });
  }
  return { id: 'permit-leads', name: 'Building permit leads', nodes, connections, settings: { executionOrder: 'v1', timezone: 'America/Chicago' }, active: false, pinData: {}, meta: {} };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = process.argv[2] ?? 'n8n'; mkdirSync(folder, { recursive: true });
  writeFileSync(`${folder}/permit-leads.json`, `${JSON.stringify(build(process.argv[3]), null, 2)}\n`);
  console.log(`${folder}/permit-leads.json`);
}
