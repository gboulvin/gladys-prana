import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PranaClient, parseInfo, parseState, maxSpeedOf } from '../src/prana.js';
import { INFO, makeState } from './helpers.js';

const recorder = (data = {}, status = 200) => {
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, ...options });
    return { ok: status === 200, status, text: async () => JSON.stringify(data) };
  };
  return { fetch, requests };
};

test('parseInfo names the model and trims the label', () => {
  const info = parseInfo(INFO);
  assert.equal(info.serial, 'ABC123');
  assert.equal(info.label, 'Living room');
  assert.equal(info.model, 'Prana 200C');
  assert.equal(info.isNeo, false);
  assert.equal(parseInfo({ ...INFO, pranaModel: '0x05' }).isNeo, true);
});

test('parseState scales temperatures and speeds, and keeps absent sensors null', () => {
  const state = parseState(makeState());
  assert.equal(state.insideTemperature, 21.5);
  assert.equal(state.outsideTemperature, 8);
  assert.equal(state.supply.maxSpeed, 6);
  assert.equal(state.modes.auto, true);
  const bare = parseState({ supply: {}, extract: {}, bounded: {} });
  assert.equal(bare.co2, null);
  assert.equal(bare.insideTemperature, null);
  assert.equal(maxSpeedOf(bare), 6, 'falls back to the usual maximum');
});

test('the client talks to /info and /getState', async () => {
  const { fetch, requests } = recorder(makeState());
  const client = new PranaClient('http://192.168.1.50/', { fetch });
  assert.equal(client.host, '192.168.1.50');
  await client.getState();
  assert.equal(requests[0].url, 'http://192.168.1.50/getState');
  assert.equal(requests[0].method, 'GET');
});

test('the commands send the payloads of the firmware', async () => {
  const { fetch, requests } = recorder();
  const client = new PranaClient('10.0.0.2', { fetch });
  await client.setSpeed('supply', 3);
  await client.setSpeedIsOn('extract', false);
  await client.setSwitch('night', true);
  await client.setBrightness(3);
  await client.setBrightness(0);
  const bodies = requests.map((r) => [new URL(r.url).pathname, JSON.parse(r.body)]);
  assert.deepEqual(bodies, [
    ['/setSpeed', { speed: 30, fanType: 'supply' }],
    ['/setSpeedIsOn', { value: false, fanType: 'extract' }],
    ['/setSwitch', { switchType: 'night', value: true }],
    ['/setBrightness', { brightness: 4 }],
    ['/setBrightness', { brightness: 0 }],
  ]);
});

test('invalid commands and failures are errors', async () => {
  assert.throws(() => new PranaClient(''), /No Prana host/);
  const client = new PranaClient('10.0.0.2', { fetch: recorder({}, 500).fetch });
  await assert.rejects(client.getState(), /HTTP 500/);
  await assert.rejects(client.setSwitch('turbo', true), /Unknown Prana mode/);
  await assert.rejects(client.setBrightness(9), /Brightness/);
  const down = new PranaClient('10.0.0.2', {
    fetch: async () => {
      throw new TypeError('fetch failed');
    },
  });
  await assert.rejects(down.getInfo(), /Cannot reach the Prana unit/);
  const garbage = new PranaClient('10.0.0.2', {
    fetch: async () => ({ ok: true, status: 200, text: async () => 'nope' }),
  });
  await assert.rejects(garbage.getInfo(), /Invalid JSON/);
});
