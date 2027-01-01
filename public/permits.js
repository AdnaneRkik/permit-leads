// The rules. They read a building permit the way the office of a flooring company would, and give a reason for every point.
// The same file runs in the n8n Code nodes, in the tests and on the page.

export const profile = {
  company: 'Brackwell Floors',
  minCost: 20000,      // smaller jobs are never under "call today"
  callFrom: 60,        // points for "call today"
  lookFrom: 35,        // points for "have a look"
  more: [],            // words that count more for you, for example ['CLINIC', 'MEDICAL']
  areas: [],           // numbers of Chicago community areas, empty means the whole city
  builders: true,      // name the builder in the mail
};

const words = (list) => new RegExp(`\\b(${list.join('|')})\\b`);

const HOME = words(['DWELLINGS?', 'DWELING', 'RESIDENCES?', 'RESIDENTIAL', 'RESID', 'SINGLE[- ]FAMILY', 'S\\.?F\\.?R\\.?', "D\\.?U\\.?(?:'?S)?", '\\d+DU', 'APARTMENTS?', 'APTS?', 'CONDO(?:MINIUM)?S?',
  'TOWNHO(?:ME|USE)S?', 'ROW ?HOUSES?', 'COACH HOUSE', 'ADU', 'HOMES?', 'HOUSE', 'BEDROOMS?', 'FLATS?', 'R-?[2345]', 'MULTI-?FAMILY', 'MULTI[- ]UNIT', 'DUPLEX']);
const PLACE = words(['OFFICES?', 'TENANT', 'RETAIL', 'RESTAURANTS?', 'STORES?', 'STOREFRONT', 'CLINIC', 'MEDICAL', 'DENTAL', 'HEALTH ?CARE', 'HOSPITAL', 'SCHOOLS?', 'CLASSROOMS?', 'UNIVERSITY', 'COLLEGE', 'HIGHER ED',
  'DAY ?CARE', 'HOTEL', 'LOBBY', 'LOBBIES', 'CORRIDORS?', 'COMMON AREAS?', 'AMENIT(?:Y|IES)', 'SALON', 'SPA', 'GYM', 'FITNESS', 'STUDIO', 'BANK', 'CHURCH', 'WORSHIP', 'MUSEUM', 'THEAT(?:ER|RE)', 'COMMUNITY CENTER',
  'DINING ROOM', 'CAFE', 'COFFEE', 'BAR', 'TAVERN', 'BAKERY', 'SHOP', 'GROCERY', 'SHOWROOM', 'WAREHOUSE', 'LABORATORY', 'LABS?', 'FACTORY', 'MANUFACTURING', 'COMMERCIAL', 'MERCANTILE', 'SUITES?', 'SHELL SPACE',
  'ANIMAL CARE', 'PHARMACY', 'LIBRARY', 'MART', 'GALLERY', 'CONCESSION', 'SHELTER', 'BREWERY', 'DENTIST', 'CAR ?WASH']);
const SHARED = words(['COMMON AREAS?', 'CORRIDORS?', 'LOBB(?:Y|IES)', 'AMENIT(?:Y|IES)', 'GROUND[- ]FLOOR (?:COMMERCIAL|RETAIL)', 'COMMERCIAL (?:SPACE|UNIT|TENANT)', 'STOREFRONT', 'RESTAURANT', 'RETAIL', 'TENANT SPACE', 'CONCESSION', 'MEDICAL', 'DENTAL']);
const GROUP = /\b(?:OCCUPANC\w*|GROUPS?|USE GROUP)[^.;)]{0,40}?\b(A-?[1-5]|B|E|M|I-?[1-4]|F-?[12]|S-?[12]|BUSINESS|MERCANTILE|ASSEMBLY)\b/;
const INSIDE = words(['BUILD[- ]?OUTS?', 'FIT[- ]?OUTS?', 'REMODEL\\w*', 'RENOVAT\\w*', 'INTERIORS? (?:AND EXTERIOR |TENANT )?(?:ALTERATIONS?|ALTERNATIONS?|WORK|REHAB\\w*|REPAIRS?|RENOVATIONS?|REMODELING)', 'INT ALTERATIONS?',
  'ALTERATIONS? (?:OF|TO) (?:THE )?INTERIOR', 'LEVEL [123] ALTERATIONS?', 'ALTERATIONS? TO (?:AN? )?(?:EXISTING )?(?:\\d+-STORY )?VACANT', 'TENANT IMP(?:RO|OR)VEMENTS?', 'PARTITIONS?', 'ALTERATIONS? (?:TO|OF|IN) (?:AN )?EXISTING (?:COMMERCIAL )?(?:OFFICE|RETAIL|RESTAURANT|TENANT|COMMERCIAL|SPACE|STOREFRONT)',
  'CONVERT\\w*', 'CHANGE OF (?:USE|OCCUPANCY)', 'RECONFIGUR\\w*', 'REHAB\\w*', 'GUT', 'RESTROOMS?', 'TOILET ROOMS?', 'CEILINGS?', '(?:SLAB|FLOOR) INFILL', 'NEW (?:CAFE|COFFEE SHOP|RESTAURANT|SALON|CLINIC|OFFICES?|STORE|BAKERY|DAY ?CARE|GYM)']);
const FLOORS = words(['FLOORING', 'FLOOR FINISH(?:ES)?', 'FINISH(?:ES)?', 'CARPET(?:ING)?', '(?<!CEILING )TILES?', 'LVT', 'VINYL(?! (?:SIDING|WINDOWS?))', 'TERRAZZO', 'HARDWOOD']);
const OUTSIDE = words(['FA[CÇ]ADE', 'SOFFIT', 'PORCH(?:ES)?', 'DECK', 'FENCE', 'ROOF(?:ING|TOP)?', 'REROOF\\w*', 'MASONRY REPAIR', 'TUCKPOINT\\w*', 'LINTELS?', 'ANTENNAS?', 'EQUIPMENT PLATFORM', 'CELL', 'SIGNS?', 'SIGNAGE', 'TENTS?',
  'CHARGING', 'PARKING', 'GARAGE', 'LANDSCAP\\w*', 'SCAFFOLD\\w*', 'CANOPY', 'AWNING', 'CURTAIN WALL', 'EXTERIOR WALL', 'PATIO', 'STAGE', 'SOLAR']);
const TECHNICAL = words(['HOOD', 'HVAC', 'RTU', 'CHILLER', 'BOILER', 'FURNACE', 'SPRINKLER', 'FIRE ALARM', 'FIRE PUMP', 'GENERATOR', 'ELEVATOR', 'ESCALATOR', 'SWITCHGEAR', 'ELECTRICAL SERVICE', 'RACKING', 'RACKS?', 'COOLING TOWER',
  'DUCTWORK', 'AIR HANDL\\w*', 'FOUNDATION', 'UNDERPIN\\w*', 'CAISSONS?', 'SLAB', 'JOISTS?', 'STEEL COLUMNS?', 'STRUCTURAL REPAIRS?']);
const DEMOLITION = words(['DEMOLITION', 'DEMO', 'WRECK\\w*', 'REMOVAL OF']);
const REBUILD = /BUILD[- ]?OUT|FIT[- ]?OUT|ALTERATION|RENOVAT|REMODEL|\bNEW\b|CONSTRUCTION OF/;
const FRONT = /EXTERIOR (?:WORK )?ONLY|EXTERIOR (?:FRONT )?(?:FA[CÇ]ADE|ALTERATIONS?|RENOVATIONS?|REPAIRS?)|FA[CÇ]ADE (?:RENOVATIONS?|ALTERATIONS?|REPAIRS?|REMODEL\w*|IMPROVEMENTS?)/;
const REALLY_INSIDE = /INTERIOR|BUILD[- ]?OUT|FIT[- ]?OUT|PARTITION|FINISHES|TENANT IMP|LOBBY|CEILING/;
const TECHNICAL_FIRST = /^(?:.{0,40}: ?)?(?:NEW |INSTALL\w* |REPLACE\w* |REPLACEMENT OF )(?:.{0,40})(?:HOOD|HVAC|RTU|ELEVATOR|FA[CÇ]ADE|PORCH|SOFFIT|ELECTRICAL SERVICE|STEEL COLUMN)/;

// Remarks of the city like "**CERTIFIED CORRECTIONS SUBJECT TO FIELD INSPECTIONS**" say nothing about the work. Other text between stars does.
const REMARK = /\*+[^*]*(?:CERTIFIED|SUBJECT TO|CONDITIONAL)[^*]*\*+|\*+ ?SELF[- ]CERT\w* ?\*+/gi;
// The building code's letters and the city's single words, in plain English.
const USES = { A: 'a restaurant, hall or theater', B: 'business space', E: 'a school', M: 'a shop', I: 'care or hospital', F: 'a factory', S: 'storage' };
const PLAIN = { tenant: 'tenant space', suite: 'office suite', suites: 'office suites', commercial: 'commercial space', mercantile: 'a shop', medical: 'medical space', dental: 'dental practice', shelter: 'a shelter', mart: 'a mini mart' };

const tidy = (t) => String(t ?? '').replace(REMARK, (m) => (m.length > 130 ? m : ' ')).replace(/\*+/g, ' ').replace(/¿/g, '"').replace(/\s+/g, ' ').trim();
const money = (n) => `$${n.toLocaleString('en-US')}`;
const UNITS = /(\d+) RESIDENTIAL UNIT\(S\), (\d+) NON-RESIDENTIAL UNIT\(S\)(?:, (\d+) INTERIOR COMMON AREAS?)?/i;

// Turns a row of the city into the few things that matter.
export function readPermit(row) {
  const text = tidy(row.work_description);
  const units = text.match(UNITS);
  const sizes = [...text.matchAll(/([\d,]{3,9})\s*(?:SQ\.? ?FT\.?|SQFT|S\.?F\.?|SQUARE FEET)(?![A-Z])/gi)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n >= 100 && n < 2e6);
  const floor = (text.match(/\b(\d{1,3})(?:ST|ND|RD|TH) (?:FLOOR|FLR|FL)\b/i) ?? text.match(/\b(?:FLOOR|LEVEL) (\d{1,3})\b/i))?.[1];
  const builder = [1, 2, 3, 4, 5, 6].find((i) => /GENERAL CONTRACTOR/.test(row[`contact_${i}_type`] ?? '') && !/OWNER/.test(row[`contact_${i}_type`]));
  return {
    permit: String(row.permit_ ?? ''),
    date: String(row.issue_date ?? '').slice(0, 10),
    type: tidy(row.permit_type).replace(/^PERMIT [–-] /, ''),
    work: row.work_type ?? '',
    address: [row.street_number, row.street_direction, row.street_name].filter(Boolean).join(' '),
    area: Number(row.community_area) || null,
    cost: Math.round(Number(row.reported_cost) || 0),
    text,
    size: sizes.length ? Math.min(...sizes) : null, // "5,638 sf of 26,492 sf" means the smaller one is being built
    floor: floor ? String(Number(floor)) : null,
    suite: text.match(/\b(?:SUITE|STE|UNIT|ROOM)S?\s*#?\s*([A-Z]?-?\d+[A-Z]*)\b/i)?.[1] ?? null,
    revises: text.match(/\bREVISION (?:TO|OF) (?:THE )?(?:EXISTING )?(?:SELF[- ]CERT )?PERMIT\s*(?:NO\.?|NUMBER|NUM|#)?\s*#?\s*([B\d]\d{6,9})/i)?.[1] ?? null,
    homes: units ? Number(units[1]) : null,
    others: units ? Number(units[2]) : null,
    shared: units?.[3] ? Number(units[3]) : null, // corridors and lobbies of an apartment building
    builder: builder ? tidy(row[`contact_${builder}_name`]) : null,
  };
}

// Points with reasons. "call" today, "look" at it yourself, or "skip".
export function judge(p, want = profile) {
  const skip = (reason) => ({ points: 0, verdict: 'skip', why: [reason] });
  if (want.areas?.length && !want.areas.includes(p.area)) return skip('outside your areas');
  if (/WRECKING|SIGNS|ELEVATOR/.test(p.type)) return skip(`a permit for ${p.type.toLowerCase()}`);
  if (/EXPRESS/.test(p.type) && !/Nonstructural Interior|Other Work/.test(p.work)) return skip(`only ${(p.work || 'small work').toLowerCase()}`);
  if (!p.text) return { points: want.lookFrom, verdict: 'look', why: ['the city gives no description'] };

  // Sentences that say where NO work happens would only confuse the words below.
  const t = p.text.toUpperCase().replace(UNITS, ' ').replace(/NON-?RESIDENTIAL/g, ' ').replace(/NO (?:NEW )?INTERIOR WORK/g, ' ').replace(/GRATING FLOORING/g, ' ')
    .replace(/RESIDENTIAL UNIT \(NO WORK IN[^)]*\)|NO WORK IN RESIDENTIAL UNITS?|NO CHANGE TO (?:INDIVIDUAL )?RESIDENTIAL UNITS?|\(NOT IN CONTRACT[^)]*\)/g, ' ').replace(/R-?[2345] \(NO WORK\)/g, ' ');
  const find = (re) => t.match(re)?.[0]?.toLowerCase();
  const homes = p.homes > 0 || (!(p.others > 0) && HOME.test(t));
  const place = p.shared > 0 ? 'common areas' : find(PLACE), group = t.match(GROUP)?.[1];
  const known = Boolean(place || group || p.others > 0);
  const use = PLAIN[place] ?? place ?? (group ? USES[group[0]] : 'not a home');
  const inside = INSIDE.test(t), outside = find(OUTSIDE), technical = find(TECHNICAL), floors = find(FLOORS);
  const technicalFirst = TECHNICAL_FIRST.test(t), tent = /\bTENTS?\b|\bSTAGE\b|ERECTION STARTS/.test(t);
  // The city also files some work inside existing buildings under "new construction".
  const isNew = /NEW CONSTRUCTION/.test(p.type) && !(inside && /EXISTING|INTERIOR|TENANT/.test(t));
  const other = () => skip(outside ? `outside work (${outside})` : technical ? `technical work (${technical})` : 'no inside work named');

  if (tent) return skip('a tent or stage for an event');
  if (FRONT.test(t) && !REALLY_INSIDE.test(t)) return skip('outside work (front of the building)');
  if (homes && !(p.shared > 0) && (p.homes > 0 || !place || !SHARED.test(t))) return skip('private homes');
  if (!known && !inside) return other();

  const why = [];
  const add = (n, reason) => why.push({ n, reason });
  if (isNew) {
    if (/CHARGING|PARKING|GARAGE/.test(outside ? outside.toUpperCase() : '') && !place) return other();
    add(homes ? 35 : 45, homes ? 'a new building with homes, only the shared rooms are for you' : 'a new building, floors come late in the job');
  } else if (inside && known) add(50, `inside work: ${use}`);
  else if (inside) add(35, 'inside work, but the use of the building is not named');
  else if (DEMOLITION.test(t) && /INTERIOR/.test(t) && place) add(55, `inside demolition: ${use}`);
  else if (place && !homes && /\bADDITION (?:TO|OF|AND)\b/.test(t)) add(45, `an addition to the building: ${use}, floors come late in the job`);
  else if (outside || technical) return other();
  else add(35, `names ${use}, but not the work`);

  if (homes && !isNew) add(-10, 'there are homes in the building too');
  if (floors) add(20, `names ${floors}`);
  if (/PREPARATORY DEMOLITION|(?<!PLUMBING )DEMO(?:LITION)? ONLY/.test(t) || (DEMOLITION.test(t) && !isNew && !REBUILD.test(t))) add(-20, 'only demolition for now, the building work comes later');
  if (inside && !floors && technicalFirst) add(-30, 'mainly technical or outside work');
  const more = (want.more ?? []).find((w) => new RegExp(`\\b${w.replace(/[^A-Z ]/gi, '').toUpperCase()}`).test(t));
  if (more) add(20, `${more.toLowerCase()} counts more for you`);
  if (p.size) add(p.size >= 5000 ? 20 : p.size >= 1500 ? 10 : 5, `${p.size.toLocaleString('en-US')} sq ft`);
  if (p.cost && p.cost !== 10000 && p.cost < want.minCost) add(-10, `small amount on the permit (${money(p.cost)})`); // $10,000 often stands there when nobody filled in a real amount
  else if (p.cost >= 100000) add(p.cost >= 500000 ? 15 : 10, `${money(p.cost)} job`);

  const sum = why.reduce((s, w) => s + w.n, 0);
  const sure = inside && place && !why.some((w) => w.n <= -20); // inside work in a named place is never thrown away
  // Nobody lays floors this month in a building that is not there yet, or while it is still being torn out.
  const later = why.some((w) => /late in the job|shared rooms|only demolition/.test(w.reason)) || why.some((w) => w.reason.startsWith('small amount'));
  const points = Math.max(sure ? want.lookFrom : 0, Math.min(later ? want.callFrom - 5 : 100, sum));
  return { points, verdict: points >= want.callFrom ? 'call' : points >= want.lookFrom ? 'look' : 'skip', why: why.map((w) => w.reason) };
}
