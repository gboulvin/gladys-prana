import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { installFakeUnit } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: '192.168.1.50' });

async function setup() {
  const unit = installFakeUnit();
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  return { unit, gladys };
}

test('set_mode turns the mode on and returns its state', async () => {
  const { unit, gladys } = await setup();
  const outputs = await SCENE_ACTIONS.set_mode(gladys, {
    fields: { mode: 'boost', enabled: true },
    config,
  });
  assert.deepEqual(outputs, { enabled: true });
  assert.equal(unit.state.boost, true);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no trigger loop');
});

test('set_mode refuses a mode the model lacks', async () => {
  installFakeUnit({ info: { manufactureId: 'NEO1', pranaModel: 5 } });
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  await assert.rejects(
    SCENE_ACTIONS.set_mode(gladys, { fields: { mode: 'boost', enabled: true }, config }),
    /no Boost mode/,
  );
});

test('set_fan_speed drives both fans by default', async () => {
  const { unit, gladys } = await setup();
  const outputs = await SCENE_ACTIONS.set_fan_speed(gladys, {
    fields: { fan: 'both', speed: 5 },
    config,
  });
  assert.deepEqual(outputs, { speed: 5 });
  const fans = unit.calls.filter((c) => c.path === '/setSpeed').map((c) => c.payload.fanType);
  assert.deepEqual(fans, ['supply', 'extract']);
  await assert.rejects(
    SCENE_ACTIONS.set_fan_speed(gladys, { fields: { fan: 'both', speed: 'x' }, config }),
    /number/,
  );
});

test('refresh returns the declared outputs only', async () => {
  const { gladys } = await setup();
  const outputs = await SCENE_ACTIONS.refresh(gladys, { config });
  assert.deepEqual(outputs, { co2: 600, temperature: 21.5, humidity: 45 });
  const declared = manifest.scene_actions
    .find((a) => a.key === 'refresh')
    .outputs.map((o) => o.key);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
});

test('every scene text exists in the four languages', () => {
  const missing = [];
  const walk = (node, path) => {
    if (node && typeof node === 'object') {
      if ('en' in node) {
        for (const lang of ['fr', 'de', 'es']) {
          if (!node[lang]) missing.push(`${path}.${lang}`);
        }
      } else {
        Object.entries(node).forEach(([k, v]) => walk(v, `${path}.${k}`));
      }
    }
  };
  walk(manifest, 'manifest');
  assert.deepEqual(missing, []);
});
