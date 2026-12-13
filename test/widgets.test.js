import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { prana } from '../src/devices/prana.js';
import { PRANA_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { installFakeUnit } from './helpers.js';

const widget = WIDGETS[PRANA_STATUS_WIDGET];
const config = normalizeConfig({ host: '192.168.1.50' });
const getContent = (gladys, cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('before the first read, the widget says what to do', async () => {
  installFakeUnit();
  const gladys = createFakeGladys();
  const content = await getContent(gladys, normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].items[0].color, 'warning');
});

test('the content is valid and its live tiles are published features', async () => {
  installFakeUnit();
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  await prana.onPoll(gladys, config);
  const content = await getContent(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  const ids = new Set(device.features.map((f) => f.external_id));
  const tiles = content.components.filter((c) => c.type === 'value');
  assert.equal(tiles.length, 3);
  for (const tile of tiles) {
    assert.ok(ids.has(tile.device_feature));
  }
  assert.equal(content.components.filter((c) => c.type === 'button').length, 2);
});

test('the buttons toggle night and boost, an unknown action fails', async () => {
  const unit = installFakeUnit();
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  await prana.onPoll(gladys, config);
  const toast = await widget.action(gladys, { actionKey: 'toggle_night', config });
  assert.equal(unit.state.night, true);
  assert.match(toast.en, /Night mode: on/);
  await widget.action(gladys, { actionKey: 'toggle_night', config });
  assert.equal(unit.state.night, false);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', config }), /Unknown widget/);
});

test('a Neo shows no boost button', async () => {
  installFakeUnit({ info: { manufactureId: 'NEO1', pranaModel: 5 } });
  const gladys = createFakeGladys();
  await buildDiscoveredDevices(gladys, config);
  const content = await getContent(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components.filter((c) => c.type === 'button').length, 1);
});

test('refreshWidgets nudges every declared widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, [PRANA_STATUS_WIDGET]);
});
