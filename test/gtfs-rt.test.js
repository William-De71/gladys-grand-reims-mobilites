import { test } from 'node:test';
import assert from 'node:assert/strict';

import { decodeFeed, readVarint } from '../src/gtfs-rt.js';
import { TRIP_UPDATES, NOW, encodeFeed, varint } from './helpers/fixtures.js';

test('varints, negative ones on 64 bits', () => {
  assert.deepEqual(readVarint(varint(300), 0), [300n, 2]);
  assert.equal(BigInt.asIntN(64, readVarint(varint(-44), 0)[0]), -44n);
  assert.throws(() => readVarint(Buffer.from([0x80]), 0), { kind: 'invalid' });
});

test('the real trip updates of Grand Reims Mobilités', () => {
  const feed = decodeFeed(TRIP_UPDATES);
  // The trip updates and the time of the fixture are one reading.
  assert.equal(feed.timestamp, NOW / 1000);
  assert.equal(feed.tripUpdates.length, 61);
  assert.deepEqual(feed.alerts, []);
  const [first] = feed.tripUpdates;
  // No start date: Grand Reims Mobilités sends the trips of the next hour only; the
  // direction sometimes.
  assert.deepEqual(
    [first.tripId, first.routeId, first.directionId, first.startDate],
    ['1980946-2026_SEPT-_REZO-Dimanche-07', 'C', null, ''],
  );
  assert.ok(feed.tripUpdates.every((update) => update.startDate === ''));
  // A time on every event, a delay on most (not on the first platform of a
  // trip, nor on the platforms of a trip not started yet); no trip
  // cancelled, no platform skipped in this reading.
  const events = feed.tripUpdates.flatMap((update) =>
    update.stops.flatMap((stop) => [stop.arrival, stop.departure].filter(Boolean)),
  );
  assert.equal(events.length, 2515);
  assert.equal(events.filter((event) => event.delay === null).length, 230);
  assert.ok(events.every((event) => Number.isFinite(event.time)));
  assert.ok(feed.tripUpdates.every((update) => !update.cancelled));
  assert.ok(feed.tripUpdates.every((update) => update.stops.every((stop) => !stop.skipped)));
  // Every trip from its first platform (stop_sequence 1, as in the GTFS):
  // the first a departure without delay, then arrival and departure alike.
  assert.ok(feed.tripUpdates.every((update) => update.stops[0].sequence === 1));
  assert.deepEqual(first.stops.slice(0, 2), [
    {
      sequence: 1,
      stopId: '347',
      arrival: null,
      departure: { delay: null, time: 1796558100 },
      skipped: false,
      noData: false,
    },
    {
      sequence: 2,
      stopId: '304',
      arrival: { delay: 3, time: 1796558223 },
      departure: { delay: 3, time: 1796558223 },
      skipped: false,
      noData: false,
    },
  ]);
  assert.equal(first.stops.length, 23);
});

test('cancelled trips, skipped stops, effects; garbage refused', () => {
  const feed = decodeFeed(
    encodeFeed({
      tripUpdates: [
        { tripId: '1', routeId: 'TRAM', cancelled: true },
        {
          tripId: '2',
          routeId: 'U4',
          directionId: 1,
          startDate: '20261206',
          stops: [
            { stopId: '596', time: 1796557000, delay: -30 },
            { stopId: '597', skipped: true },
          ],
        },
      ],
      alerts: [
        {
          id: 'a',
          routeIds: ['C'],
          stopIds: ['596'],
          effect: 1,
          url: 'https://x.fr',
        },
      ],
    }),
  );
  assert.equal(feed.tripUpdates[0].cancelled, true);
  const [arrival, skipped] = feed.tripUpdates[1].stops;
  assert.deepEqual(arrival.departure, { delay: -30, time: 1796557000 });
  assert.equal(feed.tripUpdates[1].startDate, '20261206');
  assert.equal(skipped.skipped, true);
  assert.equal(feed.tripUpdates[1].directionId, 1);
  assert.deepEqual(
    [feed.alerts[0].effect, feed.alerts[0].stopIds, feed.alerts[0].url],
    [1, ['596'], 'https://x.fr'],
  );
  assert.throws(() => decodeFeed(Buffer.from('<html>Bad Gateway</html>')), { kind: 'invalid' });
  assert.throws(() => decodeFeed(Buffer.alloc(0)), { kind: 'invalid' });
});
