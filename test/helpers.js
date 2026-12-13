// A fake Prana unit: a fetch that answers like the firmware, no network.
import { configureRuntime } from '../src/devices/prana.js';
import { PranaClient } from '../src/prana.js';

export const INFO = {
  manufactureId: 'ABC123',
  isValid: true,
  fwVersion: 42,
  pranaModel: 2,
  pranaSubtype: 1,
  label: 'Living room   ',
};

export const makeState = () => ({
  supply: { speed: 30, is_on: true, max_speed: 60 },
  extract: { speed: 30, is_on: true, max_speed: 60 },
  bounded: { speed: 30, is_on: true, max_speed: 60 },
  bound: false,
  heater: false,
  auto: true,
  auto_plus: false,
  winter: false,
  night: false,
  boost: false,
  brightness: 4,
  inside_temperature: 215,
  outside_temperature: 80,
  humidity: 45,
  co2: 600,
  voc: 120,
  air_pressure: 1013,
});

/** Install a fake unit; `unit` is mutable, `calls` records the POSTs. */
export function installFakeUnit({ info = { ...INFO }, state = makeState() } = {}) {
  const unit = { info, state, down: false, calls: [] };
  const fetch = async (url, { method, body }) => {
    if (unit.down) {
      throw new TypeError('fetch failed');
    }
    const path = new URL(url).pathname;
    const respond = (data, status = 200) => ({
      ok: status === 200,
      status,
      text: async () => JSON.stringify(data),
    });
    if (method === 'GET') {
      return respond(path === '/info' ? unit.info : unit.state);
    }
    const payload = JSON.parse(body);
    unit.calls.push({ path, payload });
    if (path === '/setSwitch') {
      unit.state[payload.switchType] = payload.value;
    } else if (path === '/setSpeed') {
      unit.state[payload.fanType].speed = payload.speed;
    } else if (path === '/setSpeedIsOn') {
      unit.state[payload.fanType].is_on = payload.value;
    } else if (path === '/setBrightness') {
      unit.state.brightness = payload.brightness;
    }
    return respond({});
  };
  configureRuntime({ clientFactory: (host) => new PranaClient(host, { fetch }) });
  return unit;
}
