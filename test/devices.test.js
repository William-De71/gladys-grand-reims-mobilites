// The traps of the Gladys core that the fake Gladys does not catch
// (community feedback, thread 11005): a device is only polled with
// should_poll AND poll_frequency, every feature needs min / max / read_only /
// has_feedback, a wrong category / type pair shows no icon nor label, and a
// single invalid field rejects the whole discovery batch.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';

import {
  stopKey,
  followedName,
  idsOf,
  parseExternalId,
  buildStopDevice,
  buildStopStates,
  DEVICE_TYPES,
} from '../src/device.js';
import { LANGUAGES } from '../src/i18n.js';
import { fakeGladys, NOW, TZ, passage } from './helpers/fixtures.js';

const OPERA_TRAM = {
  stop: { code: 'opera-cathedrale', name: 'Opéra-Cathédrale' },
  line: { id: 'TRAM', name: 'TRAM', mode: 'tram' },
  direction: 'Hôpital Debré',
};
OPERA_TRAM.key = stopKey(OPERA_TRAM.stop, OPERA_TRAM.line, OPERA_TRAM.direction);
OPERA_TRAM.name = followedName(OPERA_TRAM);
const GARE = {
  stop: { code: 'gare-centre', name: 'Gare Centre' },
  line: null,
  direction: '',
};
GARE.key = stopKey(GARE.stop, null, '');
GARE.name = followedName(GARE);
// The line 20 is the route "U20": the device uses its name.
const BRIAND_20 = {
  stop: { code: 'briand', name: 'Briand' },
  line: { id: 'U20', name: '20', mode: 'bus' },
  direction: '',
};
BRIAND_20.key = stopKey(BRIAND_20.stop, BRIAND_20.line, '');
BRIAND_20.name = followedName(BRIAND_20);
const PASSAGES = [
  passage({ time: '12:52', delay: 1 }),
  passage({ time: '13:07', delay: 0 }),
  passage({ time: '12:48', line: '20', destination: 'Fac des Sciences' }),
];
const forStop = (list) =>
  list.filter((entry) => entry.lineId === 'TRAM').sort((a, b) => a.at - b.at);

const devices = (language) => [
  buildStopDevice(fakeGladys, OPERA_TRAM, language),
  buildStopDevice(fakeGladys, GARE, language),
  buildStopDevice(fakeGladys, BRIAND_20, language),
];

// Pairs with an icon and a label in the Gladys front (front/src/utils/consts.js).
const PAIRS = [
  [DEVICE_FEATURE_CATEGORIES.TEXT, DEVICE_FEATURE_TYPES.TEXT.TEXT, undefined],
  [
    DEVICE_FEATURE_CATEGORIES.DURATION,
    DEVICE_FEATURE_TYPES.DURATION.INTEGER,
    DEVICE_FEATURE_UNITS.MINUTES,
  ],
];
test('devices are never polled by Gladys: the integration has its own timer', () => {
  for (const device of devices('en')) {
    assert.equal(device.should_poll, false, device.external_id);
    assert.equal(device.poll_frequency, undefined);
  }
});

test('every feature carries min, max, read_only and has_feedback, in every language', () => {
  for (const language of LANGUAGES) {
    for (const device of devices(language)) {
      for (const feature of device.features) {
        for (const key of ['min', 'max']) {
          assert.equal(typeof feature[key], 'number', `${feature.external_id}.${key}`);
        }
        assert.ok(feature.min <= feature.max, feature.external_id);
        assert.equal(feature.read_only, true, feature.external_id);
        assert.equal(feature.has_feedback, false, feature.external_id);
        assert.ok(feature.name.length > 0 && feature.name.length <= 255);
      }
      const names = new Set(device.features.map((feature) => feature.name));
      assert.equal(names.size, device.features.length, 'every feature has its own name');
    }
  }
});

test('category / type / unit pairs known to the Gladys front, from the SDK constants', () => {
  for (const feature of devices('en').flatMap((device) => device.features)) {
    assert.ok(
      PAIRS.some(
        ([category, type, unit]) =>
          feature.category === category && feature.type === type && feature.unit === unit,
      ),
      `${feature.external_id}: ${feature.category}/${feature.type}/${feature.unit}`,
    );
  }
});

test('ids from the code of the stop, the line name and the direction; read back', () => {
  const [opera, gare, briand] = devices('fr');
  assert.equal(
    opera.external_id,
    'ext:grand-reims-mobilites:stop:opera-cathedrale_tram_hopital-debre',
  );
  assert.equal(opera.name, 'Grand Reims Mobilités Opéra-Cathédrale (TRAM → Hôpital Debré)');
  assert.equal(opera.model, 'Grand Reims Mobilités');
  assert.equal(gare.external_id, 'ext:grand-reims-mobilites:stop:gare-centre');
  assert.equal(gare.name, 'Grand Reims Mobilités Gare Centre');
  // The line name ("20"), never the route id ("U20").
  assert.deepEqual(
    [briand.external_id, briand.name],
    ['ext:grand-reims-mobilites:stop:briand_20', 'Grand Reims Mobilités Briand (20)'],
  );
  assert.deepEqual(parseExternalId('ext:grand-reims-mobilites:stop:gare-centre:wait'), {
    type: 'stop',
    key: 'gare-centre',
  });
  assert.deepEqual(parseExternalId('ext:grand-reims-mobilites:stop:briand_20'), {
    type: 'stop',
    key: 'briand_20',
  });
  // No line device: a line id is not ours.
  assert.equal(parseExternalId('ext:grand-reims-mobilites:line:tram'), null);
  assert.equal(parseExternalId('something'), null);
  // Other accents or case in the direction: the same device.
  assert.equal(stopKey(OPERA_TRAM.stop, OPERA_TRAM.line, 'HOPITAL DEBRE'), OPERA_TRAM.key);
  assert.deepEqual(
    opera.params.map((param) => [param.name, param.value]),
    [
      ['GRM_STOP', 'Opéra-Cathédrale'],
      ['GRM_LINE', 'TRAM'],
      ['GRM_DIRECTION', 'Hôpital Debré'],
    ],
  );
  assert.deepEqual(
    gare.params.map((param) => param.name),
    ['GRM_STOP'],
  );
});

test('stop states: the next passage, the two waits and the delay', () => {
  const states = buildStopStates(fakeGladys, OPERA_TRAM, forStop(PASSAGES), {
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  const byKey = Object.fromEntries(
    states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state ?? s.text]),
  );
  // 12:39:10: the tram of 12:52, 1 min late (12:53), then the one of 13:07.
  assert.equal(byKey.wait, 13);
  assert.equal(byKey.following, 27);
  assert.equal(byKey.delay, 1);
  assert.equal(byKey.next, 'TRAM → Hôpital Debré · 13 min (+1 min de retard)');
  // An early one counts 0.
  const early = buildStopStates(fakeGladys, OPERA_TRAM, [passage({ time: '13:02', delay: -10 })], {
    language: 'fr',
    now: NOW,
    timeZone: TZ,
  });
  assert.equal(early.find((s) => s.device_feature_external_id.endsWith(':delay')).state, 0);
  // The timetable only: no delay published, the text says it.
  const scheduled = buildStopStates(
    fakeGladys,
    OPERA_TRAM,
    [passage({ time: '12:45', realtime: false })],
    { language: 'en', now: NOW, timeZone: TZ },
  );
  assert.deepEqual(
    scheduled.map((s) => s.device_feature_external_id.split(':').pop()),
    ['next', 'wait'],
  );
  assert.equal(scheduled[0].text, 'TRAM → Hôpital Debré · 5 min (timetable)');
  // At 12:39, the first trip of the next service day (04:59 on the 7th) is
  // tomorrow on the clock.
  const morning = buildStopStates(
    fakeGladys,
    OPERA_TRAM,
    [passage({ time: '28:59', realtime: false })],
    { language: 'fr', now: NOW, timeZone: TZ },
  );
  assert.equal(morning[0].text, 'TRAM → Hôpital Debré · demain 04:59 (théorique)');
  // Nothing announced: the waits are left untouched.
  const empty = buildStopStates(fakeGladys, GARE, [], { language: 'es', now: NOW });
  assert.deepEqual(
    empty.map((s) => s.text),
    ['Ningún paso anunciado'],
  );
});

test('the discovery batch and the states pass the checks of the fake host API', async (t) => {
  const gladys = createFakeGladys({});
  t.after(() => gladys.fake.shutdown());
  await gladys.connect();
  for (const language of LANGUAGES) {
    await gladys.publishDiscoveredDevices([
      buildStopDevice(gladys, OPERA_TRAM, language),
      buildStopDevice(gladys, BRIAND_20, language),
    ]);
  }
  const [stop, other] = gladys.fake.discoveredDevices;
  await gladys.fake.deviceCreated(stop);
  await gladys.fake.deviceCreated(other);
  await gladys.publishStates(
    buildStopStates(gladys, OPERA_TRAM, forStop(PASSAGES), { language: 'en', now: NOW }),
  );
  assert.equal(idsOf(gladys, DEVICE_TYPES.STOP, OPERA_TRAM.key).device, stop.external_id);
  assert.equal(idsOf(gladys, DEVICE_TYPES.STOP, BRIAND_20.key).device, other.external_id);
  assert.equal(gladys.fake.lastState(`${stop.external_id}:wait`), 13);
});
