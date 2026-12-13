import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the host', () => {
  const config = normalizeConfig({ host: ' 192.168.1.50 ', co2_alert_threshold: 800 });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(config.co2_alert_threshold, 800);
});

test('normalizeConfig coerces numeric strings coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '600', co2_alert_threshold: '900' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.co2_alert_threshold, 900);
});

test('normalizeConfig falls back to the default for an invalid number', () => {
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 60);
});
