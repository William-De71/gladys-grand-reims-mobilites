import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  zipEntries,
  readEntry,
  splitCsvLine,
  eachRow,
  gtfsSeconds,
  serviceDates,
  readGtfs,
  prettyName,
} from '../src/gtfs.js';
import { GTFS_ZIP, makeZip, gtfsFiles } from './helpers/fixtures.js';

test('a zip, deflated or stored, read through its central directory', async () => {
  for (const store of [false, true]) {
    const zip = makeZip({ 'a.txt': 'héllo', 'dir/b.txt': 'b' }, { store });
    const entries = zipEntries(zip);
    assert.deepEqual([...entries.keys()], ['a.txt', 'b.txt']);
    assert.equal((await readEntry(zip, entries, 'a.txt')).toString('utf8'), 'héllo');
    assert.equal(await readEntry(zip, entries, 'none.txt'), null);
  }
  assert.throws(() => zipEntries(Buffer.from('not a zip at all, not at all')), {
    kind: 'invalid',
  });
});

test('CSV: quotes, CRLF, a byte order mark', () => {
  assert.deepEqual(splitCsvLine('a,"b, c",d'), ['a', 'b, c', 'd']);
  assert.deepEqual(splitCsvLine('"say ""hi""",x'), ['say "hi"', 'x']);
  const rows = [];
  eachRow(Buffer.from('﻿id,name\r\n1,"Gare, Reims"\r\n\r\n2,COMEDIE\r\n'), (row, column) =>
    rows.push([row[column('id')], row[column('name')]]),
  );
  assert.deepEqual(rows, [
    ['1', 'Gare, Reims'],
    ['2', 'COMEDIE'],
  ]);
  eachRow(null, () => assert.fail('no row'));
});

test('GTFS times beyond midnight; the dates of the services', () => {
  assert.equal(gtfsSeconds('06:43:00'), 6 * 3600 + 43 * 60);
  assert.equal(gtfsSeconds('25:10:30'), 25 * 3600 + 10 * 60 + 30);
  assert.equal(gtfsSeconds('soon'), null);
  const calendar = Buffer.from(
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n' +
      'WEEK,1,1,1,1,1,0,0,20261001,20261231\n',
  );
  const dates = Buffer.from(
    'service_id,date,exception_type\nWEEK,20261028,2\nSUN,20261101,1\nOLD,20250101,1\n',
  );
  assert.deepEqual(Object.fromEntries(serviceDates(calendar, dates, '20261026', '20261102')), {
    WEEK: ['20261026', '20261027', '20261029', '20261030', '20261102'],
    SUN: ['20261101'],
  });
});

test('names in capitals: title case, accents of the common words, acronyms kept', () => {
  assert.equal(prettyName('OPERA-CATHEDRALE'), 'Opéra-Cathédrale');
  assert.equal(prettyName('HOPITAL DEBRE'), 'Hôpital Debré');
  assert.equal(prettyName('REPUBLIQUE'), 'République');
  assert.equal(prettyName('GARE CHAMP. TGV'), 'Gare Champ. TGV');
  assert.equal(prettyName('CHU-ENTREE NORD'), 'CHU-Entrée Nord');
  assert.equal(prettyName('P+R THILLOIS'), 'P+R Thillois');
  assert.equal(prettyName('ZI POMPELLE'), 'ZI Pompelle');
  assert.equal(prettyName('C.C. CERNAY'), 'C.C. Cernay');
  assert.equal(prettyName("CITE DE L'AIR"), "Cité de l'Air");
  assert.equal(prettyName("D'ORVES"), "D'Orves");
  assert.equal(prettyName('ST-ETIENNE/SUI.'), 'St-Étienne/Sui.');
  assert.equal(prettyName('ST-ETIENNE - D20'), 'St-Étienne - D20');
  assert.equal(prettyName('ALEXANDRE 1ER'), 'Alexandre 1er');
  assert.equal(prettyName('FAC DES SCIENCES'), 'Fac des Sciences');
  assert.equal(prettyName('  SAINT  JOHN PERSE '), 'Saint John Perse');
  // A word holding a lower-case letter stays as written.
  assert.equal(prettyName('Navette de Noël'), 'Navette de Noël');
  assert.equal(prettyName(''), '');
});

test('the GTFS of Grand Reims Mobilités: reference data, then the departures of some platforms', async () => {
  const reference = await readGtfs(GTFS_ZIP);
  // The routes in the order of the file, without route_sort_order; the
  // route ids are the names (the lines 20 to 25, absent from the fixture,
  // are "U20" to "U25"); the tram is route_type 0.
  assert.deepEqual(
    reference.routes.map((route) => [route.id, route.shortName, route.type, route.sortOrder]),
    [
      ['C', 'C', 3, null],
      ['TRAM', 'TRAM', 0, null],
      ['O1', 'O1', 3, null],
      ['U1', 'U1', 3, null],
      ['U2', 'U2', 3, null],
      ['U3', 'U3', 3, null],
      ['U4', 'U4', 3, null],
      ['U6', 'U6', 3, null],
      ['U7', 'U7', 3, null],
      ['U8', 'U8', 3, null],
      ['O2', 'O2', 3, null],
    ],
  );
  // The platforms only: the stations (location_type 1) are skipped.
  assert.equal(reference.stops.length, 478);
  assert.equal(reference.timetable, null);
  assert.ok(!reference.stops.some((stop) => stop.id === '103026'));
  assert.deepEqual(
    reference.stops.filter((stop) => stop.name === 'Gare Centre').map((stop) => stop.id),
    ['346', '347', '348', '349', '350', '351', '352', '353', '1173', '1175'],
  );
  // The names in title case, with their accents.
  assert.ok(reference.stops.some((stop) => stop.name === 'Opéra-Cathédrale'));
  assert.ok(reference.stops.some((stop) => stop.name === 'Hôpital Debré'));
  // Opéra-Cathédrale: the tram at 596 / 597; a bay of the station: its buses.
  const lines = (id) => reference.linesByStop[id];
  assert.deepEqual(lines('596'), ['TRAM']);
  assert.deepEqual(lines('590'), ['O1', 'O2']);
  assert.deepEqual(lines('346'), ['O1', 'O2', 'U1', 'U3', 'U7', 'U8']);
  const ids = ['596', '597'];
  const { timetable } = await readGtfs(GTFS_ZIP, {
    stopIds: new Set(ids),
    from: '20261206',
    to: '20261207',
  });
  assert.equal(timetable.rows.length, 16);
  assert.deepEqual(
    ids.map((id) => timetable.rows.filter((row) => row[1] === id).length),
    [7, 9],
  );
  // calendar.txt and calendar_dates.txt: the Sunday, then the Monday morning.
  assert.deepEqual(timetable.services, {
    '11950:30-51-64': ['20261206'],
    '11950:19-51-31': ['20261207'],
  });
  // The headsign, in title case with its accents.
  assert.deepEqual(timetable.trips['1980039-2026_SEPT-_REZO-Dimanche-07'], [
    'TRAM',
    '11950:30-51-64',
    'Neufchâtel',
    1,
  ]);
  for (const [tripId, stopId, seconds] of timetable.rows) {
    assert.ok(ids.includes(stopId));
    assert.ok(seconds >= 5 * 3600 && seconds <= 14 * 3600, `${tripId} ${seconds}`);
    const trip = timetable.trips[tripId];
    assert.ok(timetable.services[trip[1]].length > 0, tripId);
  }
  // A terminus is an arrival, never a departure: the last stop of a trip
  // (its highest stop_sequence).
  const files = gtfsFiles();
  const rows = files['stop_times.txt']
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => line.split(','));
  const tripId = rows.at(-1)[0];
  const last = rows
    .filter((row) => row[0] === tripId)
    .sort((a, b) => Number(b[4]) - Number(a[4]))[0];
  const { timetable: end } = await readGtfs(GTFS_ZIP, {
    stopIds: new Set([last[3]]),
    from: '20261205',
    to: '20261212',
  });
  assert.ok(!end.rows.some(([id]) => id === last[0]));
});

test('on demand (pickup_type 2): never a departure', async () => {
  // Grand Reims Mobilités sends no call on demand today: a tram at Opéra-Cathédrale turned
  // into one by hand.
  const files = gtfsFiles();
  const trip = '1980113-2026_SEPT-_REZO-Dimanche-07';
  const onDemand = files['stop_times.txt'].replace(
    /^(1980113-2026_SEPT-_REZO-Dimanche-07,12:39:00,12:40:00,597,12,),/m,
    '$12,',
  );
  assert.notEqual(onDemand, files['stop_times.txt']);
  const stopIds = new Set(['596', '597']);
  const range = { stopIds, from: '20261206', to: '20261206' };
  const { timetable: regular } = await readGtfs(GTFS_ZIP, range);
  const { timetable } = await readGtfs(makeZip({ ...files, 'stop_times.txt': onDemand }), range);
  assert.ok(regular.rows.some(([tripId]) => tripId === trip));
  assert.ok(!timetable.rows.some(([tripId]) => tripId === trip));
  assert.equal(timetable.rows.length, regular.rows.length - 1);
});

test('headsigns: "Direction_X" loses its prefix, "Aller" / "Retour" take the last stop', async () => {
  const files = {
    'routes.txt': 'route_id,route_short_name,route_type\nR,9,3\n',
    'stops.txt': 'stop_id,stop_name,stop_lat,stop_lon\nS1,UN,49.25,4.03\nS2,DEUX,49.26,4.03\n',
    'trips.txt':
      'route_id,service_id,trip_id,trip_headsign\nR,W,t1,Direction_Deux\nR,W,t2,Aller\nR,W,t3,\n',
    'calendar.txt':
      'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n' +
      'W,1,1,1,1,1,1,1,20261201,20261231\n',
    'stop_times.txt':
      'trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type\n' +
      't1,08:00:00,08:00:00,S1,1,0\nt1,08:05:00,08:05:00,S2,2,0\n' +
      't2,09:00:00,09:00:00,S1,1,\nt2,09:05:00,09:05:00,S2,2,\n' +
      't3,10:00:00,10:00:00,S1,1,2\nt3,10:05:00,10:05:00,S2,2,2\n',
  };
  const zip = makeZip(files);
  const reference = await readGtfs(zip);
  assert.deepEqual(reference.linesByStop, { S1: ['R'], S2: ['R'] });
  const { timetable } = await readGtfs(zip, {
    stopIds: new Set(['S1']),
    from: '20261203',
    to: '20261203',
  });
  assert.deepEqual(
    timetable.rows.map(([tripId]) => [tripId, timetable.trips[tripId][2]]),
    [
      ['t1', 'Deux'],
      ['t2', 'Deux'],
    ],
  );
  // A line on demand everywhere is no line.
  const onDemand = await readGtfs(
    makeZip({
      ...files,
      'stop_times.txt': files['stop_times.txt'].replace(/,0\n/g, ',2\n').replace(/,\n/g, ',2\n'),
    }),
  );
  assert.deepEqual(onDemand.routes, []);
});

test('a GTFS without its files is refused', async () => {
  await assert.rejects(readGtfs(makeZip({ 'agency.txt': 'agency_id\n1\n' })), {
    kind: 'invalid',
  });
});
