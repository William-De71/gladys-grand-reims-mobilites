// The widget contents pass the validator of the SDK (what the core would
// drop or truncate), in every language.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';

import {
  buildDeparturesWidget,
  messageContent,
  readCount,
  routeValue,
  BOARD_COUNT,
  WIDGETS,
} from '../src/widgets.js';
import { LANGUAGES } from '../src/i18n.js';
import { NOW, TZ, passage, fixturePassages } from './helpers/fixtures.js';

const OPERA = await fixturePassages('Opéra-Cathédrale');
const GARE = await fixturePassages('Gare Centre');
const COMEDIE = await fixturePassages('Comédie');

/**
 * @description Assert that the core would keep the content whole.
 * @param {object} content - The content.
 * @param {string} label - For the message.
 */
function assertValid(content, label) {
  assert.deepEqual(validateWidgetContent(content), [], label);
}

test('one widget only: the departures (Grand Reims Mobilités publishes no traffic)', () => {
  assert.deepEqual(WIDGETS, { DEPARTURES: 'departures' });
});

test('departures widget: one compact row per route, soonest first, in every language', () => {
  for (const language of LANGUAGES) {
    const content = buildDeparturesWidget({
      title: 'Gare Centre',
      passages: GARE,
      readAt: NOW,
      count: 6,
      language,
      now: NOW,
      timeZone: TZ,
    });
    assertValid(content, language);
    const [heading, caption, status] = content.components;
    assert.equal(heading.text, 'Gare Centre');
    assert.match(caption.text, /^Grand Reims Mobilités · .*12:39/);
    assert.equal(status.items.length, 6);
  }
  // The station: the buses of every bay and the tram, the late ones (4 min)
  // first; a delay under 5 minutes keeps its row green.
  const station = buildDeparturesWidget({
    title: 'Gare Centre',
    passages: GARE,
    readAt: NOW,
    count: 6,
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  assert.deepEqual(
    station.components[2].items.map((item) => [item.label, item.value, item.color]),
    [
      ['U3 → C.C. Cernay', 'À l’approche · 43 min', 'success'],
      ['U1 → C.C. Cernay', '1 min · 28 min', 'success'],
      ['U3 → Maurencienne', '1 min · 44 min', 'success'],
      ['U7 → Boutreaux', '1 min · 37 min', 'success'],
      ['TRAM → Neufchâtel', '4 min · 17 min', 'success'],
      ['TRAM → Gare Champ. TGV', '5 min · 33 min', 'success'],
    ],
  );
  // Opéra-Cathédrale: the tram towards Neufchâtel at the platform now.
  const opera = buildDeparturesWidget({
    title: 'Opéra-Cathédrale',
    passages: OPERA,
    readAt: NOW,
    count: 6,
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  assert.deepEqual(
    opera.components[2].items.map((item) => [item.label, item.value, item.color]),
    [
      ['TRAM → Neufchâtel', 'À l’approche · 14 min', 'success'],
      ['U8 → Champea', '2 min · 38 min', 'success'],
      ['O2 → Gare Centre', '3 min · 30 min', 'success'],
      ['U1 → C.C. Cernay', '5 min · 32 min', 'success'],
      ['U2 → Route de Witry', '9 min · 40 min', 'success'],
      ['TRAM → Gare Champ. TGV', '9 min · 37 min', 'success'],
    ],
  );
});

test('departures widget: a cancelled trip and a late one colour their row', () => {
  const passages = [
    passage({ time: '12:44', cancelled: true, trip: 'C1' }),
    passage({ time: '12:52', trip: 'C2' }),
    passage({ time: '12:42', line: 'U4', destination: 'Orgeval', delay: 6 }),
    passage({ time: '12:46', line: 'O2', destination: 'Gare Centre' }),
  ].sort((a, b) => a.at - b.at);
  const content = buildDeparturesWidget({
    title: 'Opéra-Cathédrale',
    passages,
    readAt: NOW,
    count: 6,
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  assertValid(content, 'troubled');
  assert.deepEqual(
    content.components[2].items.map((item) => [item.label, item.value, item.color]),
    [
      ['O2 → Gare Centre', '6 min', 'success'],
      ['U4 → Orgeval', '8 min', 'warning'],
      ['TRAM → Hôpital Debré', 'supprimé 12:44 · 12 min', 'warning'],
    ],
  );
});

test('departures widget: the two next trips, the cancellations of the hour, the colour of what is shown', () => {
  const rows = (passages) =>
    buildDeparturesWidget({
      title: 'Opéra-Cathédrale',
      passages: passages.sort((a, b) => a.at - b.at),
      readAt: NOW,
      count: 6,
      language: 'fr',
      now: NOW,
      timeZone: TZ,
    }).components[2].items.map((item) => [item.label, item.value, item.color]);
  // A short destination: room for two trips and a cancellation.
  const short = (fields) => passage({ destination: 'Royale', ...fields });
  // A cancellation after the two next trips is shown: it explains the orange.
  assert.deepEqual(
    rows([
      short({ time: '12:46' }),
      short({ time: '12:56' }),
      short({ time: '13:06', cancelled: true }),
    ]),
    [['TRAM → Royale', '6 min · 16 min · supprimé 13:06', 'warning']],
  );
  // A cancellation between two trips does not hide the second one.
  assert.deepEqual(
    rows([
      short({ time: '12:46' }),
      short({ time: '12:56', cancelled: true }),
      short({ time: '13:06' }),
    ]),
    [['TRAM → Royale', '6 min · supprimé 12:56 · 26 min', 'warning']],
  );
  // Beyond the hour, the same service day: still two trips.
  assert.deepEqual(rows([short({ time: '13:59' }), short({ time: '14:08' })]), [
    ['TRAM → Royale', '13:59 · 14:08', 'success'],
  ]);
  // Too long for one line: the trip after the next goes first, then the
  // latest cancellations; the next trip that runs always stays.
  const far = (fields) => passage({ destination: 'Gare Champ. TGV', ...fields });
  assert.deepEqual(
    rows([
      far({ time: '12:43', cancelled: true }),
      far({ time: '12:44', cancelled: true }),
      far({ time: '12:47' }),
      far({ time: '13:01' }),
    ]),
    [['TRAM → Gare Champ. TGV', 'supprimé 12:43 · 7 min', 'warning']],
  );
  // A row cut down to its next trip is no longer orange for what it hides.
  const longest = (fields) =>
    passage({
      destination: 'Saint-Étienne-sur-Suippe / Bazancourt Gare / Isles-sur-Suippe Mairie',
      ...fields,
    });
  assert.deepEqual(
    rows([longest({ time: '12:44', cancelled: true }), longest({ time: '12:47' })]).map(
      ([, value, color]) => [value, color],
    ),
    [['7 min', 'success']],
  );
});

test('departures widget: times beyond an hour, the next days, nothing announced', () => {
  const options = { language: 'en', now: NOW, timeZone: TZ };
  const late = [passage({ time: '12:46' }), passage({ time: '13:12', realtime: false })];
  assert.equal(routeValue(late, options), '6 min · 32 min');
  // Later today on the clock stays a plain time.
  assert.equal(routeValue([passage({ time: '14:08' })], options), '14:08');
  const timetable = (time) => passage({ time, realtime: false });
  assert.equal(routeValue([timetable('23:50')], options), '23:50');
  const sunday = buildDeparturesWidget({
    title: 'Hôpital Debré',
    passages: [timetable('28:59'), timetable('29:20')],
    readAt: NOW,
    count: 6,
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  assertValid(sunday, 'tomorrow');
  assert.equal(sunday.components[2].items[0].value, 'demain 04:59');
  assert.equal(routeValue([timetable('53:10')], options), 'Tue 05:10');
  const empty = buildDeparturesWidget({
    title: 'Hôpital Debré',
    passages: [],
    readAt: NOW,
    count: 6,
    language: 'de',
    now: NOW,
    timeZone: TZ,
  });
  assertValid(empty, 'empty');
  assert.equal(
    empty.components[1].text,
    'Keine Abfahrt angekündigt. Grand Reims Mobilités · aktualisiert um 12:39.',
  );
  assert.equal(empty.ttl_seconds, 300);
});

test('departures widget: several stops in one list, a row per stop then its routes', () => {
  const content = buildDeparturesWidget({
    boards: [
      {
        title: 'Opéra-Cathédrale',
        label: 'Opéra-Cathédrale',
        passages: OPERA.filter((p) => p.lineId === 'TRAM'),
        readAt: NOW,
      },
      { title: 'Comédie', label: 'Comédie', passages: COMEDIE, readAt: NOW - 60000 },
      { title: 'Hôpital Debré', label: 'Hôpital Debré', passages: [], readAt: NOW },
    ],
    count: 6,
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  assertValid(content, 'several');
  const [heading, caption, status] = content.components;
  // Cut to the length the core keeps.
  assert.equal(heading.text, 'Opéra-Cathédrale · Comédie · Hôpital De…');
  assert.equal(caption.text, 'Grand Reims Mobilités');
  assert.equal(status.items[0].icon, 'map-pin');
  assert.equal(status.items[0].value, 'lu à 12:39');
  // Ten rows at most: each stop keeps its row, its routes share the rest.
  assert.deepEqual(
    status.items.map((item) => [item.label, item.value]),
    [
      ['Opéra-Cathédrale', 'lu à 12:39'],
      ['TRAM → Neufchâtel', 'À l’approche · 14 min'],
      ['TRAM → Gare Champ. TGV', '9 min · 37 min'],
      ['Comédie', 'lu à 12:38'],
      ['U7 → Hôpital Debré', '1 min · 41 min'],
      ['U8 → Champea', '9 min · 45 min'],
      ['Hôpital Debré', 'Aucun passage annoncé'],
    ],
  );
  assert.ok(status.items.length <= 10);
});

test('messages and settings', () => {
  assertValid(messageContent('Hello'), 'message');
  assert.equal(readCount(undefined, BOARD_COUNT), BOARD_COUNT.default);
  assert.equal(readCount('99', BOARD_COUNT), BOARD_COUNT.max);
  assert.equal(readCount(0, BOARD_COUNT), BOARD_COUNT.min);
});
