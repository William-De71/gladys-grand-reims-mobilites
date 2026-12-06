import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

import {
  fold,
  slug,
  lineOf,
  byLine,
  groupStops,
  findLine,
  findStop,
  shortId,
  searchStops,
  gtfsDate,
  createNetwork,
  MODES,
} from '../src/network.js';
import { readGtfs } from '../src/gtfs.js';
import { createGrandReimsClient } from '../src/grand-reims-api.js';
import { createStore } from '../src/store.js';
import { newDaySince } from '../src/time.js';
import {
  GTFS_ZIP,
  NOW,
  TZ,
  fakeGrandReims,
  makeZip,
  gtfsFiles,
  GTFS_URL,
  TRIP_UPDATES_URL,
  storePath,
  silent,
  GTFS_LAST_MODIFIED,
} from './helpers/fixtures.js';
import { fingerprint } from '../src/grand-reims-api.js';

const reference = await readGtfs(GTFS_ZIP);
const lines = reference.routes.map(lineOf).sort(byLine);
const stops = groupStops(reference.stops, reference.linesByStop);

test('names folded for comparisons, slugs for the ids', () => {
  assert.equal(fold('Opéra-Cathédrale'), 'opera cathedrale');
  assert.equal(fold('Gare Champ. TGV'), 'gare champ tgv');
  assert.equal(slug('P+R Thillois'), 'p-r-thillois');
  assert.equal(slug('Hôpital Debré'), 'hopital-debre');
  assert.equal(gtfsDate(NOW, TZ), '20261206');
  // The short form of a GTFS id: Grand Reims Mobilités sends plain ids.
  assert.equal(shortId('596'), '596');
  assert.equal(shortId('REI:StopPoint:596'), '596');
  assert.equal(shortId(''), '');
});

test('lines: route id, public name, mode and colour, in the order of Grand Reims Mobilités', () => {
  assert.deepEqual(
    lines.find((line) => line.name === 'U4'),
    {
      id: 'U4',
      name: 'U4',
      longName: 'U4-ORGEVAL <> BLANCS MONTS',
      mode: MODES.BUS,
      color: '#80BC45',
      order: null,
    },
  );
  // No route_sort_order: the tram first, then the buses as on the map of
  // the network: the urban lines, the Optimales, the shuttle C.
  assert.deepEqual(
    lines.map((line) => [line.name, line.mode]),
    [
      ['TRAM', 'tram'],
      ['U1', 'bus'],
      ['U2', 'bus'],
      ['U3', 'bus'],
      ['U4', 'bus'],
      ['U6', 'bus'],
      ['U7', 'bus'],
      ['U8', 'bus'],
      ['O1', 'bus'],
      ['O2', 'bus'],
      ['C', 'bus'],
    ],
  );
  // The whole network: the lines 20 to 25 (route ids U20 to U25) after U8,
  // then O, C, the express E, the school S, the others; any other route
  // type is a bus.
  const plan = [
    { id: 'NOEL', shortName: 'NOEL', type: 3 },
    { id: 'S2', shortName: 'S2', type: 3 },
    { id: 'E7', shortName: 'E7', type: 3 },
    { id: 'E1', shortName: 'E1', type: 3 },
    { id: 'C', shortName: 'C', type: 3 },
    { id: 'O1', shortName: 'O1', type: 3 },
    { id: 'U21', shortName: '21', type: 3 },
    { id: 'U20', shortName: '20', type: 3 },
    { id: 'U8', shortName: 'U8', type: 3 },
    { id: 'U1', shortName: 'U1', type: 3 },
    { id: 'TRAM', shortName: 'TRAM', type: 0 },
    { id: '9', shortName: '9', type: 3 },
    { id: 'X', shortName: 'X', type: 6 },
  ]
    .map(lineOf)
    .sort(byLine);
  assert.deepEqual(
    plan.map((line) => line.name),
    ['TRAM', 'U1', 'U8', '20', '21', 'O1', 'C', 'E1', 'E7', 'S2', '9', 'NOEL', 'X'],
  );
  assert.equal(plan.find((line) => line.id === 'X').mode, MODES.BUS);
  // A network that sends its order keeps it.
  const ordered = [
    { id: '2', shortName: '2', type: 3, sortOrder: 1 },
    { id: 'T', shortName: 'T', type: 0, sortOrder: 2 },
  ]
    .map(lineOf)
    .sort(byLine);
  assert.deepEqual(
    ordered.map((line) => line.id),
    ['2', 'T'],
  );
});

test('a line is typed the way users read it: its name first, its route id last', () => {
  const id = (typed) => findLine(lines, typed)?.id ?? null;
  assert.equal(id('TRAM'), 'TRAM');
  assert.equal(id('tram'), 'TRAM');
  assert.equal(id('Tramway'), 'TRAM');
  assert.equal(id('Straßenbahn'), 'TRAM');
  assert.equal(id('tranvía'), 'TRAM');
  assert.equal(id('U4'), 'U4');
  assert.equal(id('u4'), 'U4');
  assert.equal(id('ligne U1'), 'U1');
  assert.equal(id('bus C'), 'C');
  assert.equal(id('O2'), 'O2');
  // The lines 20 to 25: by their name or their route id.
  const network = [...lines, lineOf({ id: 'U20', shortName: '20', type: 3 })];
  assert.equal(findLine(network, '20')?.id, 'U20');
  assert.equal(findLine(network, 'ligne 20')?.id, 'U20');
  assert.equal(findLine(network, 'U20')?.id, 'U20');
  // Not in the fixture, or not a line: unknown.
  assert.equal(id('E1'), null);
  assert.equal(id('21'), null);
  assert.equal(id('A'), null);
  assert.equal(id(''), null);
});

test('stops: the platforms of one name in one place, their codes and lines', () => {
  assert.equal(stops.length, 235);
  // Opéra-Cathédrale: the tram (596, 597) and the bays of the buses.
  assert.deepEqual(
    stops.find((stop) => stop.name === 'Opéra-Cathédrale'),
    {
      code: 'opera-cathedrale',
      name: 'Opéra-Cathédrale',
      ids: ['590', '591', '596', '597', '602', '603'],
      platforms: ['590', '591', '596', '597', '602', '603'],
      lines: ['O1', 'O2', 'TRAM', 'U2', 'U1', 'U8'],
      lat: 49.25434,
      lon: 4.03139,
    },
  );
  // Gare Centre: the tram and every bay of the buses make one stop.
  const station = stops.find((stop) => stop.name === 'Gare Centre');
  assert.equal(station.code, 'gare-centre');
  assert.equal(station.ids.length, 10);
  assert.ok(station.platforms.includes('348'));
  assert.ok(station.platforms.includes('1175'));
  assert.equal(station.lines.length, 10);
  assert.ok(station.lines.includes('TRAM'));
  // Comédie: the tram and three buses.
  assert.deepEqual(stops.find((stop) => stop.name === 'Comédie').lines, ['U7', 'U1', 'U8', 'TRAM']);
  // Every code is unique; no homonym today.
  assert.equal(new Set(stops.map((stop) => stop.code)).size, stops.length);
  // A name in two places makes two stops, "-2" for the place of the
  // greater smallest platform id.
  const homonyms = groupStops(
    [
      { id: '20', code: '', name: 'Mairie', lat: 49.25, lon: 4.03 },
      { id: '21', code: '', name: 'Mairie', lat: 49.2505, lon: 4.0305 },
      { id: '10', code: '', name: 'Mairie', lat: 49.3, lon: 4.08 },
      { id: '31', code: '', name: 'Witry Gambetta', lat: 0, lon: 0 },
      { id: '32', code: '', name: 'Witry - Gambetta', lat: 0, lon: 0 },
    ],
    {},
  );
  assert.deepEqual(
    homonyms.map((stop) => [stop.code, stop.ids]),
    [
      ['mairie', ['10']],
      ['mairie-2', ['20', '21']],
      ['witry-gambetta', ['31', '32']],
    ],
  );
});

test('a stop is typed by its name, a few of its words or a platform id', () => {
  const name = (typed) => findStop(stops, typed)?.name ?? null;
  assert.equal(name('Opéra-Cathédrale'), 'Opéra-Cathédrale');
  assert.equal(name('OPERA-CATHEDRALE'), 'Opéra-Cathédrale');
  assert.equal(name('opera cathedrale'), 'Opéra-Cathédrale');
  assert.equal(name('gare centre'), 'Gare Centre');
  assert.equal(name('gare-centre'), 'Gare Centre');
  assert.equal(name('comedie'), 'Comédie');
  assert.equal(name('cathedrale'), 'Cathédrale');
  assert.equal(name('john perse'), 'Saint John Perse');
  // A platform id.
  assert.equal(name('596'), 'Opéra-Cathédrale');
  assert.equal(name('1175'), 'Gare Centre');
  // "Cathédrale", "Opéra-Cathédrale": the user says which.
  assert.equal(name('cathedr'), null);
  assert.equal(name('saint'), null);
  assert.equal(name('Nulle part'), null);
  assert.equal(name(''), null);
  assert.deepEqual(
    searchStops(stops, 'gare').map((stop) => stop.name),
    ['Gare Centre', 'Gare Champ. TGV', 'Gare Clairmarais', 'St Brice Gare'],
  );
  assert.deepEqual(searchStops(stops, '  '), []);
});

/**
 * @description A network on the fake Grand Reims Mobilités, with its store.
 * @param {object} [options] - `{ path, clock }`.
 * @returns {Promise<object>} `{ network, api, fetch, store, clock, path }`.
 */
async function network({ path = storePath(), clock = { now: NOW } } = {}) {
  const fetch = fakeGrandReims();
  const api = createGrandReimsClient({
    fetch,
    now: () => clock.now,
    gtfsUrl: GTFS_URL,
    tripUpdatesUrl: TRIP_UPDATES_URL,
  });
  const store = createStore({ path });
  await store.load();
  return {
    network: createNetwork({
      api,
      store,
      zipPath: join(dirname(path), 'grand-reims-mobilites-gtfs.zip'),
      now: () => clock.now,
      isNewDay: (since) => newDaySince(since, clock.now, TZ),
      timeZone: TZ,
      logger: silent,
    }),
    api,
    fetch,
    store,
    clock,
    path,
  };
}

test('the timetable is read once, kept with the zip, asked again with If-Modified-Since', async () => {
  const first = await network();
  assert.equal((await first.network.lines()).length, 11);
  assert.equal((await first.network.stops()).length, 235);
  await first.network.resolveStop('comedie');
  assert.equal(first.fetch.calls.length, 1);
  assert.equal(first.store.data.network.version, GTFS_LAST_MODIFIED);
  assert.ok(existsSync(join(dirname(first.path), 'grand-reims-mobilites-gtfs.zip')));
  // A restart: the store and the zip, nothing downloaded.
  const restart = await network({ path: first.path });
  assert.equal((await restart.network.resolveLine('ligne U4')).id, 'U4');
  assert.equal(restart.fetch.calls.length, 0);
  // The next day (after 04:00): asked again, a 304, nothing read.
  restart.clock.now = NOW + 24 * 3600 * 1000;
  await restart.network.lines();
  assert.deepEqual(
    restart.fetch.calls.map((call) => [call.path, call.headers['if-modified-since']]),
    [[GTFS_URL, GTFS_LAST_MODIFIED]],
  );
  assert.equal(restart.api.requests.notModified, 1);
  // A new timetable is read: a line less.
  const files = gtfsFiles();
  restart.fetch.state.zip = makeZip({
    ...files,
    'routes.txt': files['routes.txt']
      .split('\n')
      .filter((line) => !line.startsWith('O2,'))
      .join('\n'),
  });
  restart.fetch.state.lastModified = 'Sat, 05 Dec 2026 18:30:00 GMT';
  assert.equal((await restart.network.lines(true)).length, 10);
  assert.equal(restart.store.data.network.version, 'Sat, 05 Dec 2026 18:30:00 GMT');
  // A failure keeps what is known.
  restart.fetch.state.fail = 503;
  assert.equal((await restart.network.lines(true)).length, 10);
});

test('a server without Last-Modified: the zip compared by its SHA-1', async () => {
  const { network: net, fetch, store } = await network();
  fetch.state.lastModified = '';
  await net.lines();
  assert.equal(store.data.network.version, fingerprint(GTFS_ZIP));
});

test('without anything kept, a failure is an error', async () => {
  const { network: net, fetch } = await network();
  fetch.state.fail = 'network';
  await assert.rejects(net.lines(), { kind: 'unreachable' });
});

test('the timetable of the stops: built from the zip, kept while it holds them', async () => {
  const { network: net } = await network();
  const opera = await net.resolveStop('opera cathedrale');
  const station = await net.resolveStop('gare centre');
  const first = await net.timetable([opera]);
  assert.deepEqual(first.codes, ['opera-cathedrale']);
  // From yesterday (by the calendar) to six days ahead.
  assert.equal(first.from, '20261205');
  assert.equal(first.to, '20261212');
  assert.ok(first.rows.length > 10);
  assert.ok(first.rows.every(([, stopId]) => opera.ids.includes(stopId)));
  // Kept as is for the same stop.
  assert.equal(await net.timetable([opera]), first);
  // Another stop: both.
  const both = await net.timetable([station]);
  assert.deepEqual(both.codes, ['opera-cathedrale', 'gare-centre']);
  assert.equal(net.describeTimetable().stops.length, 2);
  // The lines of its stop.
  assert.deepEqual(net.linesOfPlatform('596'), ['O1', 'O2', 'TRAM', 'U2', 'U1', 'U8']);
  assert.equal(net.peekLine('U4').name, 'U4');
  assert.equal(net.peekLine('TRAM').mode, 'tram');
  assert.equal(net.peekLine('C').mode, 'bus');
});
