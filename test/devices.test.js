import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  createPoller,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { prana, getRuntime } from '../src/devices/prana.js';
import { normalizeConfig } from '../src/config.js';
import { installFakeUnit } from './helpers.js';

const config = normalizeConfig({ host: '192.168.1.50' });

async function setup(options) {
  const unit = installFakeUnit(options);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  return { unit, gladys, device };
}

const featureId = (gladys, device, suffix) =>
  device.features.find((f) => f.external_id.endsWith(suffix)).external_id;
const lastState = (gladys, id) =>
  gladys.fake.states.findLast((s) => s.device_feature_external_id === id)?.state;

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string');
    assert.equal(typeof bp.deviceExternalId, 'function');
    assert.equal(typeof bp.buildDevices, 'function');
  }
});

test('nothing is discovered without a host, or when the unit is down', async () => {
  const unit = installFakeUnit();
  const gladys = createFakeGladys();
  assert.deepEqual(await buildDiscoveredDevices(gladys, normalizeConfig()), []);
  unit.down = true;
  assert.deepEqual(await buildDiscoveredDevices(gladys, config), []);
});

test('the discovery payload is accepted by Gladys and keyed on the serial', async () => {
  const { gladys, device } = await setup();
  await gladys.publishDiscoveredDevices([device]);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(device.name, 'Living room');
  assert.ok(device.external_id.includes('ABC123'));
  assert.equal(findBlueprintByDevice(gladys, device), prana);
  for (const feature of device.features) {
    for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[column], undefined, `${feature.name}: ${column}`);
    }
    assert.ok(feature.min <= feature.max);
  }
  const names = device.features.map((f) => f.name);
  assert.ok(names.includes('CO2') && names.includes('Boost') && names.includes('Heater'));
});

test('a Prana Neo has no boost nor heater, and absent sensors are left out', async () => {
  const state = { supply: {}, extract: {}, bounded: {}, humidity: 50 };
  const { device } = await setup({ info: { manufactureId: 'NEO1', pranaModel: 5 }, state });
  const names = device.features.map((f) => f.name);
  assert.ok(!names.includes('Boost') && !names.includes('Heater'));
  assert.ok(names.includes('Humidity') && !names.includes('CO2'));
});

test('a poll publishes the unit states', async () => {
  const { gladys, device } = await setup();
  await prana.onPoll(gladys, config);
  assert.equal(lastState(gladys, featureId(gladys, device, 'co2')), 600);
  assert.equal(lastState(gladys, featureId(gladys, device, 'inside-temperature')), 21.5);
  assert.equal(lastState(gladys, featureId(gladys, device, 'supply-speed')), 3);
  assert.equal(lastState(gladys, featureId(gladys, device, 'brightness')), 3);
  assert.equal(lastState(gladys, featureId(gladys, device, 'mode-auto')), 1);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first read only sets the baseline');
});

test('the CO2 trigger fires once, when the threshold is crossed', async () => {
  const { unit, gladys } = await setup();
  await prana.onPoll(gladys, config);
  unit.state.co2 = 1200;
  await prana.onPoll(gladys, config);
  await prana.onPoll(gladys, config);
  const events = gladys.fake.sceneEvents.filter((e) => e.key === 'co2_threshold_exceeded');
  assert.equal(events.length, 1);
  assert.equal(events[0].data.co2, 1200);
  assert.equal(events[0].data.threshold, 1000);
  unit.state.co2 = 500;
  await prana.onPoll(gladys, config);
  unit.state.co2 = 1500;
  await prana.onPoll(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 2, 'fires again after coming back below');
});

test('a mode changed outside Gladys fires mode_changed', async () => {
  const { unit, gladys } = await setup();
  await prana.onPoll(gladys, config);
  unit.state.night = true;
  await prana.onPoll(gladys, config);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, 'mode_changed');
  assert.equal(event.data.mode, 'night');
  assert.equal(event.data.enabled, true);
});

test('the unit going offline fires device_offline once, and recovery clears it', async () => {
  const { unit, gladys } = await setup();
  await prana.onPoll(gladys, config);
  unit.down = true;
  await assert.rejects(prana.onPoll(gladys, config));
  await assert.rejects(prana.onPoll(gladys, config));
  const offline = gladys.fake.sceneEvents.filter((e) => e.key === 'device_offline');
  assert.equal(offline.length, 1);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  unit.down = false;
  await prana.onPoll(gladys, config);
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(getRuntime().online, true);
});

test('a mode command is sent, read back and fires no trigger', async () => {
  const { unit, gladys, device } = await setup();
  await prana.onPoll(gladys, config);
  const feature = device.features.find((f) => f.name === 'Night');
  await prana.onSetValue(gladys, { device, feature, value: 1, config });
  assert.deepEqual(unit.calls.at(-1), {
    path: '/setSwitch',
    payload: { switchType: 'night', value: true },
  });
  assert.equal(lastState(gladys, feature.external_id), 1);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('a speed command sets the speed and turns the fan on, 0 turns it off', async () => {
  const { unit, gladys, device } = await setup();
  const feature = device.features.find((f) => f.name === 'Extract fan speed');
  await prana.onSetValue(gladys, { device, feature, value: 4, config });
  assert.deepEqual(
    unit.calls.map((c) => c.path),
    ['/setSpeed', '/setSpeedIsOn'],
  );
  assert.equal(lastState(gladys, feature.external_id), 4);
  await prana.onSetValue(gladys, { device, feature, value: 0, config });
  assert.deepEqual(unit.calls.at(-1).payload, { value: false, fanType: 'extract' });
  assert.equal(lastState(gladys, feature.external_id), 0);
});

test('in bound mode one command drives both fans', async () => {
  const { unit, gladys, device } = await setup();
  unit.state.bound = true;
  await prana.onPoll(gladys, config);
  unit.calls.length = 0;
  const feature = device.features.find((f) => f.name === 'Supply fan speed');
  await prana.onSetValue(gladys, { device, feature, value: 2, config });
  assert.ok(unit.calls.every((c) => c.payload.fanType === 'bounded'));
});

test('the brightness is a level, and an unknown feature is refused', async () => {
  const { unit, gladys, device } = await setup();
  const feature = device.features.find((f) => f.name === 'Display brightness');
  await prana.onSetValue(gladys, { device, feature, value: 6, config });
  assert.deepEqual(unit.calls.at(-1).payload, { brightness: 32 });
  await assert.rejects(
    prana.onSetValue(gladys, { device, feature: { external_id: 'nope' }, value: 1, config }),
    /Unknown feature/,
  );
});

test('the test_connection action reports the model', async () => {
  const { gladys } = await setup();
  const message = await prana.actions.test_connection(gladys, { config });
  assert.match(message.en, /Prana 200C.*ABC123/);
  assert.ok(message.fr && message.de && message.es);
  await assert.rejects(prana.actions.test_connection(gladys, { config: normalizeConfig() }));
});

test('the poller applies the configured interval', async () => {
  const { gladys, device } = await setup();
  const poll = createPoller();
  const slow = normalizeConfig({ host: '1.2.3.4', poll_frequency: 600 });
  assert.equal(await poll(gladys, device, slow), true);
  assert.equal(await poll(gladys, device, slow), false, 'not due yet');
  assert.equal(await createPoller()(gladys, { external_id: 'other' }, slow), false);
});
