import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  directionTerms,
  serviceStart,
  indexTripUpdates,
  applyRealtime,
  buildPassages,
  minutesLeft,
  upcomingPassages,
  cancelledPassages,
  routeOf,
} from '../src/departures.js';
import { decodeFeed } from '../src/gtfs-rt.js';
import {
  NOW,
  TRIP_UPDATES,
  encodeFeed,
  paris,
  passage,
  fixturePassages,
  GTFS_ZIP,
} from './helpers/fixtures.js';
import { readGtfs } from '../src/gtfs.js';
import { groupStops } from '../src/network.js';

const MINUTE = 60 * 1000;
const index = (tripUpdates) => indexTripUpdates(decodeFeed(encodeFeed({ tripUpdates })));

test('GTFS times count from noon minus 12 hours, even when the clocks change', () => {
  assert.equal(serviceStart('20261206'), Date.parse('2026-12-05T23:00:00Z'));
  // 25 October 2026: back to winter time at 03:00. Noon minus 12 hours is
  // 01:00 summer time, not midnight.
  assert.equal(serviceStart('20261025'), Date.parse('2026-10-24T23:00:00Z'));
  // The time of the fixture is 12:39:10 of the service day of the 6th.
  assert.equal(paris('12:39:10'), NOW);
  assert.deepEqual(directionTerms('Hôpital Debré | Gare Champ. TGV'), [
    'hopital debre',
    'gare champ tgv',
  ]);
  assert.deepEqual(directionTerms(''), []);
});

test('real time: the estimate of the platform closest to the timetable', () => {
  const scheduled = paris('12:40');
  const at = (minutes) => (scheduled + minutes * MINUTE) / 1000;
  const OPERA = '596';
  const VESLE = '837';
  const COMEDIE = '150';
  const updates = index([
    {
      // A loop calls twice at one platform.
      tripId: '1',
      stops: [
        { stopId: OPERA, time: at(-40), delay: 0 },
        { stopId: VESLE, time: at(-5), delay: 0 },
        { stopId: OPERA, time: at(3), delay: 180 },
        { stopId: OPERA, time: at(2), delay: 120 },
      ],
    },
    { tripId: '2', cancelled: true },
    // A skipped platform.
    { tripId: '3', stops: [{ stopId: OPERA, skipped: true }] },
    // Grand Reims Mobilités leaves out the platforms due beyond the hour: the platform
    // before gives its delay to one without an estimate.
    { tripId: '4', stops: [{ stopId: VESLE, time: at(-5) + 30, delay: 30 }] },
  ]);
  assert.deepEqual(applyRealtime(updates.get('1'), OPERA, scheduled, NOW), {
    at: scheduled + 2 * MINUTE,
    realtime: true,
    cancelled: false,
    passed: false,
  });
  assert.equal(applyRealtime(updates.get('2'), OPERA, scheduled, NOW).cancelled, true);
  // A cancelled trip of today says nothing of tomorrow.
  assert.equal(
    applyRealtime(updates.get('2'), OPERA, scheduled + 24 * 60 * MINUTE, NOW).cancelled,
    false,
  );
  assert.equal(applyRealtime(updates.get('3'), OPERA, scheduled + MINUTE, NOW).cancelled, true);
  // No update, or one of another day: the timetable only.
  assert.deepEqual(applyRealtime(undefined, OPERA, scheduled, NOW), {
    at: scheduled,
    realtime: false,
    cancelled: false,
    passed: false,
  });
  assert.equal(
    applyRealtime(updates.get('1'), OPERA, scheduled + 24 * 60 * MINUTE, NOW).realtime,
    false,
  );
  assert.deepEqual(applyRealtime(updates.get('4'), COMEDIE, scheduled, NOW), {
    at: scheduled + 30000,
    realtime: true,
    cancelled: false,
    passed: false,
  });
  // A platform missing from the update of the run with no delay before it
  // (Grand Reims Mobilités always sends one today), due within half an hour, is passed.
  const missing = index([{ tripId: '5', stops: [{ stopId: VESLE, time: at(-5) }] }]);
  assert.deepEqual(applyRealtime(missing.get('5'), COMEDIE, scheduled, NOW), {
    at: scheduled,
    realtime: false,
    cancelled: false,
    passed: true,
  });
  // Due later, it keeps its timetable.
  assert.deepEqual(applyRealtime(missing.get('5'), COMEDIE, scheduled + 35 * MINUTE, NOW), {
    at: scheduled + 35 * MINUTE,
    realtime: false,
    cancelled: false,
    passed: false,
  });
  // The run of another day (21 hours later) says nothing of it.
  assert.equal(
    applyRealtime(missing.get('5'), COMEDIE, scheduled + 21 * 60 * MINUTE, NOW).passed,
    false,
  );
});

test('the real feed: a time and a delay per platform, the hour ahead only', async () => {
  const updates = indexTripUpdates(decodeFeed(TRIP_UPDATES));
  assert.equal(updates.size, 61);
  // The U8 towards Champea, due at 12:38 at Opéra-Cathédrale: 238 s late.
  const champea = updates.get('2056441-2026_SEPT-_REZO-Dimanche-07');
  assert.deepEqual(
    champea.stops.find((stop) => stop.stopId === '603'),
    { stopId: '603', at: 1796557318000, delay: 238, skipped: false },
  );
  // Every platform from the first, those already left included.
  const tram = updates.get('1980113-2026_SEPT-_REZO-Dimanche-07');
  assert.equal(tram.stops.length, 22);
  assert.equal(tram.stops[0].stopId, '776');
  // Late, it is still announced at Opéra-Cathédrale, where the timetable
  // alone has it gone.
  const opera = await fixturePassages('Opéra-Cathédrale');
  const timetable = await fixturePassages('Opéra-Cathédrale', { realtime: false });
  const trips = (list) => list.map((p) => p.trip.split('@')[0]);
  assert.ok(trips(opera).includes('2056441-2026_SEPT-_REZO-Dimanche-07'));
  assert.ok(!trips(timetable).includes('2056441-2026_SEPT-_REZO-Dimanche-07'));
  assert.equal(opera.length, timetable.length + 1);
  assert.ok(timetable.every((p) => !p.realtime && p.delay === 0));
  // The tram towards Gare Champ. TGV due at 13:45, beyond the hour of the
  // feed: Opéra-Cathédrale is not in its update, the delay of the last
  // platform sent carries over.
  const tgv = opera.find((p) => p.trip.startsWith('1980108-'));
  assert.ok(
    !updates.get('1980108-2026_SEPT-_REZO-Dimanche-07').stops.some((s) => s.stopId === '596'),
  );
  assert.deepEqual([tgv.realtime, tgv.delay, tgv.at - tgv.scheduled], [true, 1, 34000]);
});

test('the passages of a real stop: timetable, real time, filters', async () => {
  const station = await fixturePassages('Gare Centre');
  assert.equal(station.length, 41);
  assert.ok(station.every((p, i) => i === 0 || station[i - 1].at <= p.at));
  // The delay is the estimate minus the timetable.
  assert.deepEqual(
    station
      .slice(0, 4)
      .map((p) => [p.line, p.destination, p.realtime, p.delay, minutesLeft(p, NOW)]),
    [
      ['U3', 'C.C. Cernay', true, 1, 0],
      ['U1', 'C.C. Cernay', true, 4, 1],
      ['U3', 'Maurencienne', true, 2, 1],
      ['U7', 'Boutreaux', true, 4, 1],
    ],
  );
  // Every bay of the station: the tram and 9 bus lines.
  assert.equal(new Set(station.map((p) => p.line)).size, 10);
  assert.ok(station.every((p) => p.at > NOW - 30000 && p.at <= NOW + 24 * 60 * MINUTE));
  const routes = Map.groupBy(station, routeOf);
  assert.ok([...routes.values()].every((list) => list.length <= 8));
  // Filters: the tram towards Hôpital Debré at Opéra-Cathédrale, the U1
  // both ways at Gare Centre.
  const tram = await fixturePassages('Opéra-Cathédrale', {
    lineId: 'TRAM',
    direction: 'debre',
  });
  assert.deepEqual(
    tram.map((p) => [p.trip.split('@')[0], p.realtime, p.cancelled]),
    [
      ['1980071-2026_SEPT-_REZO-Dimanche-07', true, false],
      ['1980019-2026_SEPT-_REZO-Dimanche-07', true, false],
    ],
  );
  const lineU1 = await fixturePassages('Gare Centre', { lineId: 'U1' });
  assert.deepEqual(
    lineU1.map((p) => [p.destination, p.realtime, p.delay]),
    [
      ['C.C. Cernay', true, 4],
      ['P+R Thillois', false, 0],
      ['C.C. Cernay', true, 0],
      ['P+R Thillois', true, 0],
      ['C.C. Cernay', false, 0],
    ],
  );
  assert.deepEqual(buildPassages({ timetable: null, stop: { ids: [] }, now: NOW }), []);
});

test('a line silent for three hours: its first departure of the next 24 hours', async () => {
  const reference = await readGtfs(GTFS_ZIP);
  const stop = groupStops(reference.stops, reference.linesByStop).find((s) => s.name === 'Comédie');
  const { timetable } = await readGtfs(GTFS_ZIP, {
    stopIds: new Set(stop.ids),
    from: '20261205',
    to: '20261212',
  });
  // Sunday 20:00 (the fixture holds no evening): the first tram and buses
  // of Monday.
  const list = buildPassages({ timetable, stop, now: paris('20:00') });
  assert.deepEqual(
    list.map((p) => [p.line, p.destination, p.trip, p.realtime, p.at]),
    [
      ['TRAM', 'Neufchâtel', '2156432-2026_SEPT-_REZO-Semaine-18@20261207', false, paris('29:16')],
      ['U1', 'C.C. Cernay', '1975866-2026_SEPT-_REZO-Semaine-18@20261207', false, paris('29:35')],
      ['U1', 'P+R Thillois', '1975865-2026_SEPT-_REZO-Semaine-18@20261207', false, paris('29:39')],
    ],
  );
});

test('a trip with every platform skipped or cancelled: a cancelled passage', async () => {
  // Nothing is cancelled in the feed of the fixture: the tram towards
  // Hôpital Debré of 13:03 turned into a cancelled trip, the one of 13:31
  // with its platforms skipped, by hand.
  const list = (await fixturePassages('Opéra-Cathédrale')).filter((p) => p.lineId === 'TRAM');
  assert.equal(cancelledPassages(list, NOW).length, 0);
  const reference = await readGtfs(GTFS_ZIP);
  const stop = groupStops(reference.stops, reference.linesByStop).find(
    (s) => s.name === 'Opéra-Cathédrale',
  );
  const { timetable } = await readGtfs(GTFS_ZIP, {
    stopIds: new Set(stop.ids),
    from: '20261205',
    to: '20261212',
  });
  const realtime = index([
    { tripId: '1980071-2026_SEPT-_REZO-Dimanche-07', cancelled: true },
    {
      tripId: '1980019-2026_SEPT-_REZO-Dimanche-07',
      stops: [{ stopId: '596', skipped: true }],
    },
  ]);
  const passages = buildPassages({ timetable, stop, realtime, now: NOW, lineId: 'TRAM' });
  assert.deepEqual(
    cancelledPassages(passages, NOW).map((p) => [p.trip.split('@')[0], p.destination, p.realtime]),
    [
      ['1980071-2026_SEPT-_REZO-Dimanche-07', 'Hôpital Debré', false],
      ['1980019-2026_SEPT-_REZO-Dimanche-07', 'Hôpital Debré', false],
    ],
  );
  assert.equal(upcomingPassages(passages, NOW).length, passages.length - 2);
});

test('an early vehicle gone from the platform is not announced', () => {
  const OPERA = '596';
  const timetable = {
    services: { W: ['20261206'] },
    trips: {
      t1: ['TRAM', 'W', 'Hôpital Debré', 0],
      t2: ['TRAM', 'W', 'Hôpital Debré', 0],
    },
    rows: [
      ['t1', OPERA, (12 * 60 + 41) * 60],
      ['t2', OPERA, (12 * 60 + 55) * 60],
    ],
  };
  const realtime = index([
    // t1 is ahead of its time: Opéra-Cathédrale is already left (its
    // estimate in the past).
    { tripId: 't1', stops: [{ stopId: OPERA, time: NOW / 1000 - 60, delay: -170 }] },
    { tripId: 't2', stops: [{ stopId: OPERA, time: (NOW + 16 * MINUTE) / 1000 - 10, delay: 0 }] },
  ]);
  const list = buildPassages({ timetable, stop: { ids: [OPERA] }, realtime, now: NOW });
  assert.deepEqual(
    list.map((p) => [p.trip, p.realtime, p.delay]),
    [['t2@20261206', true, 0]],
  );
  // Without real time, the timetable.
  assert.equal(buildPassages({ timetable, stop: { ids: [OPERA] }, now: NOW }).length, 2);
});

test('a trip leaving from two platforms of one stop is listed once', () => {
  const timetable = {
    services: { W: ['20261206'] },
    trips: { t1: ['U4', 'W', 'Orgeval', 0] },
    rows: [
      ['t1', '1173', (12 * 60 + 40) * 60],
      ['t1', '350', (12 * 60 + 42) * 60],
    ],
  };
  const list = buildPassages({
    timetable,
    stop: { ids: ['1173', '350'] },
    now: NOW,
    lineName: (id) => id,
  });
  assert.deepEqual(
    list.map((p) => [p.line, p.platform]),
    [['U4', '350']],
  );
});

test('waits, the passages to come, the cancelled ones', () => {
  const list = [
    passage({ time: '12:38:30' }),
    passage({ time: '12:47', cancelled: true }),
    passage({ time: '12:51' }),
  ];
  assert.equal(minutesLeft(list[2], NOW), 11);
  assert.equal(minutesLeft(list[0], NOW), 0);
  assert.deepEqual(
    upcomingPassages(list, NOW).map((p) => p.trip),
    ['TRAM-12:51'],
  );
  assert.deepEqual(
    cancelledPassages(list, NOW).map((p) => p.trip),
    ['TRAM-12:47'],
  );
  assert.equal(routeOf(list[0]), 'TRAM|hopital debre');
  assert.equal(passage({ line: '20' }).lineId, 'U20');
});
