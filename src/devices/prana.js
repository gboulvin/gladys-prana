// -----------------------------------------------------------------------------
// Device type: PRANA heat recovery ventilator (one unit, reached by its IP).
//
// The unit exposes:
//   - two fans (supply, extract), speed 0 (off) to the model maximum;
//   - on/off modes: auto, auto+, winter, night, boost, heater, bound (a Prana
//     Neo has neither boost nor heater);
//   - the display brightness;
//   - the sensors the model has: temperatures, humidity, CO2, VOC, pressure.
//
// The device is identified by the SERIAL NUMBER the unit reports on /info,
// never by its IP: the address can change, the serial cannot.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import {
  BRIGHTNESS_MAX_LEVEL,
  FAN_TYPES,
  PranaClient,
  SWITCH_TYPES,
  maxSpeedOf,
} from '../prana.js';

const DEVICE_TYPE = 'prana';
const logger = createLogger({ name: DEVICE_TYPE });

export const CO2_THRESHOLD_TRIGGER = 'co2_threshold_exceeded';
export const MODE_CHANGED_TRIGGER = 'mode_changed';
export const DEVICE_OFFLINE_TRIGGER = 'device_offline';

// Feature keys: external ids are forever, never rename one.
const FEATURE = {
  SUPPLY_SPEED: 'supply-speed',
  EXTRACT_SPEED: 'extract-speed',
  BRIGHTNESS: 'brightness',
  INSIDE_TEMPERATURE: 'inside-temperature',
  OUTSIDE_TEMPERATURE: 'outside-temperature',
  HUMIDITY: 'humidity',
  CO2: 'co2',
  VOC: 'voc',
  PRESSURE: 'pressure',
};
const modeFeature = (mode) => `mode-${mode.replace('_', '-')}`;

const HEARTBEAT_MS = 30 * 60 * 1000;

const MODE_LABELS = {
  auto: 'Auto',
  auto_plus: 'Auto+',
  winter: 'Winter',
  night: 'Night',
  boost: 'Boost',
  heater: 'Heater',
  bound: 'Bound fans',
};
const NEO_MISSING_MODES = ['boost', 'heater'];

// Runtime state of the unit (one unit per integration).
const runtime = {
  clientFactory: (host) => new PranaClient(host),
  serial: null,
  info: null,
  state: null,
  online: null,
  co2Exceeded: false,
};

/** Tests only: swap the HTTP client, and forget what was learnt. */
export function configureRuntime({ clientFactory } = {}) {
  runtime.clientFactory = clientFactory ?? ((host) => new PranaClient(host));
  Object.assign(runtime, {
    serial: null,
    info: null,
    state: null,
    online: null,
    co2Exceeded: false,
  });
}

export function getRuntime() {
  return { info: runtime.info, state: runtime.state, online: runtime.online };
}

const clientFor = (config) => runtime.clientFactory(config.host);

/** The modes this model has. */
export function supportedModes(info) {
  return SWITCH_TYPES.filter((mode) => !(info?.isNeo && NEO_MISSING_MODES.includes(mode)));
}

const sensorFeatures = (ids, state) =>
  [
    [
      FEATURE.INSIDE_TEMPERATURE,
      'Inside temperature',
      DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      DEVICE_FEATURE_UNITS.CELSIUS,
      -50,
      80,
      state.insideTemperature,
    ],
    [
      FEATURE.OUTSIDE_TEMPERATURE,
      'Outside temperature',
      DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
      DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      DEVICE_FEATURE_UNITS.CELSIUS,
      -50,
      80,
      state.outsideTemperature,
    ],
    [
      FEATURE.HUMIDITY,
      'Humidity',
      DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
      DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      DEVICE_FEATURE_UNITS.PERCENT,
      0,
      100,
      state.humidity,
    ],
    [
      FEATURE.CO2,
      'CO2',
      DEVICE_FEATURE_CATEGORIES.CO2_SENSOR,
      DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      DEVICE_FEATURE_UNITS.PPM,
      0,
      10000,
      state.co2,
    ],
    [
      FEATURE.VOC,
      'VOC',
      DEVICE_FEATURE_CATEGORIES.VOC_SENSOR,
      DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      DEVICE_FEATURE_UNITS.PPB,
      0,
      10000,
      state.voc,
    ],
    [
      FEATURE.PRESSURE,
      'Air pressure',
      DEVICE_FEATURE_CATEGORIES.PRESSURE_SENSOR,
      DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
      DEVICE_FEATURE_UNITS.HECTO_PASCAL,
      300,
      1100,
      state.pressure,
    ],
  ]
    // A sensor the unit does not report is left out.
    .filter(([, , , , , , , value]) => value !== null)
    .map(([key, name, category, type, unit, min, max]) => ({
      name,
      external_id: ids.feature(key),
      category,
      type,
      unit,
      min,
      max,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    }));

/** The discovery payload, from what the unit reports. */
export function buildDevice(gladys, { info, state }) {
  const ids = gladys.externalIds(DEVICE_TYPE, info.serial);
  const maxSpeed = maxSpeedOf(state);
  const speedFeature = (key, name) => ({
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.FAN,
    type: DEVICE_FEATURE_TYPES.FAN.SPEED,
    min: 0,
    max: maxSpeed,
    read_only: false,
    has_feedback: true,
    keep_history: true,
  });
  return {
    name: info.label || info.model,
    external_id: ids.device,
    model: info.model,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      speedFeature(FEATURE.SUPPLY_SPEED, 'Supply fan speed'),
      speedFeature(FEATURE.EXTRACT_SPEED, 'Extract fan speed'),
      ...supportedModes(info).map((mode) => ({
        name: MODE_LABELS[mode],
        external_id: ids.feature(modeFeature(mode)),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      })),
      {
        name: 'Display brightness',
        external_id: ids.feature(FEATURE.BRIGHTNESS),
        category: DEVICE_FEATURE_CATEGORIES.LIGHT,
        type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
        min: 0,
        max: BRIGHTNESS_MAX_LEVEL,
        read_only: false,
        has_feedback: true,
        keep_history: false,
      },
      ...sensorFeatures(ids, state),
    ],
  };
}

/**
 * Ask the unit who it is and publishable device; resolves `null` when no host
 * is configured or the unit does not answer (nothing to discover yet).
 */
export async function discover(gladys, config) {
  if (!config.host) {
    return null;
  }
  try {
    const client = clientFor(config);
    const [info, state] = await Promise.all([client.getInfo(), client.getState()]);
    if (!info.serial) {
      throw new Error('The unit reported no serial number');
    }
    runtime.serial = info.serial;
    runtime.info = info;
    runtime.state = state;
    return buildDevice(gladys, { info, state });
  } catch (err) {
    logger.warn(`Discovery failed: ${err.message}`);
    return null;
  }
}

export const prana = {
  key: DEVICE_TYPE,
  sceneTriggers: [CO2_THRESHOLD_TRIGGER, MODE_CHANGED_TRIGGER, DEVICE_OFFLINE_TRIGGER],

  // `null` until the unit has been reached once: no device matches yet.
  deviceExternalId(gladys) {
    return runtime.serial ? gladys.externalIds(DEVICE_TYPE, runtime.serial).device : null;
  },

  async buildDevices(gladys, config) {
    const device = await discover(gladys, config);
    return device ? [device] : [];
  },
};

// States to publish for a unit state; a feature the model lacks is skipped.
function statesOf(gladys, state) {
  const ids = gladys.externalIds(DEVICE_TYPE, runtime.serial);
  const speedOf = (name) => {
    const fan = state.modes.bound ? state.bounded : state[name];
    return fan.isOn ? fan.speed : 0;
  };
  const entries = [
    [FEATURE.SUPPLY_SPEED, speedOf('supply')],
    [FEATURE.EXTRACT_SPEED, speedOf('extract')],
    [FEATURE.BRIGHTNESS, brightnessLevel(state.brightness)],
    ...supportedModes(runtime.info).map((mode) => [modeFeature(mode), state.modes[mode] ? 1 : 0]),
    [FEATURE.INSIDE_TEMPERATURE, state.insideTemperature],
    [FEATURE.OUTSIDE_TEMPERATURE, state.outsideTemperature],
    [FEATURE.HUMIDITY, state.humidity],
    [FEATURE.CO2, state.co2],
    [FEATURE.VOC, state.voc],
    [FEATURE.PRESSURE, state.pressure],
  ];
  return entries
    .filter(([, value]) => value !== null)
    .map(([key, value]) => ({ device_feature_external_id: ids.feature(key), state: value }));
}

// The unit reports the brightness as 0 or 2 ** (level - 1).
function brightnessLevel(raw) {
  return raw > 0 ? Math.round(Math.log2(raw)) + 1 : 0;
}

async function publish(gladys, state) {
  await gladys.publishChangedStates(statesOf(gladys, state), { heartbeat: HEARTBEAT_MS });
}

async function setOnline(gladys, online) {
  if (runtime.online === online) {
    return;
  }
  const wasOnline = runtime.online;
  runtime.online = online;
  if (online) {
    await gladys.setConnectionStatus(true);
  } else {
    await gladys.setConnectionStatus(false, {
      en: 'The Prana unit does not answer, check its IP address and Wi-Fi.',
      fr: "L'unité Prana ne répond pas, vérifiez son adresse IP et le Wi-Fi.",
      de: 'Das Prana-Gerät antwortet nicht, prüfen Sie IP-Adresse und WLAN.',
      es: 'La unidad Prana no responde, compruebe su dirección IP y el Wi-Fi.',
    });
    // Only a unit that WAS answering went offline: not a first failed read.
    if (wasOnline === true && runtime.serial) {
      await gladys.publishSceneEvent(DEVICE_OFFLINE_TRIGGER, {
        device: gladys.externalIds(DEVICE_TYPE, runtime.serial).device,
      });
    }
  }
}

// Fire the triggers for what changed since the last read. The first read only
// sets the baseline. `silent` is for our own commands: a scene action never
// fires the trigger of its own effect (it would loop).
async function detectChanges(gladys, previous, state, config, { silent = false } = {}) {
  const device = gladys.externalIds(DEVICE_TYPE, runtime.serial).device;
  const exceeded = state.co2 !== null && state.co2 > config.co2_alert_threshold;
  const crossed = exceeded && !runtime.co2Exceeded;
  runtime.co2Exceeded = exceeded;
  if (silent || !previous) {
    return;
  }
  if (crossed) {
    await gladys.publishSceneEvent(CO2_THRESHOLD_TRIGGER, {
      device,
      co2: state.co2,
      threshold: config.co2_alert_threshold,
    });
  }
  for (const mode of supportedModes(runtime.info)) {
    if (previous.modes[mode] !== state.modes[mode]) {
      await gladys.publishSceneEvent(MODE_CHANGED_TRIGGER, {
        device,
        mode,
        enabled: state.modes[mode],
      });
    }
  }
}

/** Read the unit, publish its states and fire the triggers. */
export async function refresh(gladys, config, options) {
  let state;
  try {
    state = await clientFor(config).getState();
  } catch (err) {
    logger.warn(`Read failed: ${err.message}`);
    await setOnline(gladys, false);
    throw err;
  }
  const previous = runtime.state;
  runtime.state = state;
  await setOnline(gladys, true);
  await publish(gladys, state);
  await detectChanges(gladys, previous, state, config, options);
  return state;
}

prana.onPoll = (gladys, config) => refresh(gladys, config);

// ---- Commands ---------------------------------------------------------------

// The state known for a command: the last read, or a fresh one.
async function knownState(config) {
  return runtime.state ?? (runtime.state = await clientFor(config).getState());
}

async function applyFanSpeed(client, state, fan, speed) {
  // In bound mode one motor command drives both fans.
  const fanType = state.modes.bound ? FAN_TYPES.BOUNDED : fan;
  const max = maxSpeedOf(state);
  const steps = Math.min(Math.max(Math.round(speed), 0), max);
  if (steps === 0) {
    await client.setSpeedIsOn(fanType, false);
    return;
  }
  await client.setSpeed(fanType, steps);
  await client.setSpeedIsOn(fanType, true);
}

/** Set a fan speed: `fan` is 'supply', 'extract' or 'both'. */
export async function setFanSpeed(gladys, config, fan, speed) {
  const client = clientFor(config);
  const state = await knownState(config);
  const fans = fan === 'both' ? [FAN_TYPES.SUPPLY, FAN_TYPES.EXTRACT] : [fan];
  for (const name of state.modes.bound ? [fans[0]] : fans) {
    await applyFanSpeed(client, state, name, speed);
  }
  return refresh(gladys, config, { silent: true });
}

/** Turn a mode on or off. */
export async function setMode(gladys, config, mode, enabled) {
  const info = runtime.info ?? (await clientFor(config).getInfo());
  if (!supportedModes(info).includes(mode)) {
    throw new Error(`This Prana model has no ${MODE_LABELS[mode] ?? mode} mode`);
  }
  await clientFor(config).setSwitch(mode, Boolean(enabled));
  return refresh(gladys, config, { silent: true });
}

export async function setBrightness(gladys, config, level) {
  await clientFor(config).setBrightness(Math.round(level));
  return refresh(gladys, config, { silent: true });
}

prana.onSetValue = async (gladys, { feature, value, config }) => {
  const ids = gladys.externalIds(DEVICE_TYPE, runtime.serial);
  const is = (key) => feature.external_id === ids.feature(key);
  if (is(FEATURE.SUPPLY_SPEED)) {
    await setFanSpeed(gladys, config, FAN_TYPES.SUPPLY, value);
  } else if (is(FEATURE.EXTRACT_SPEED)) {
    await setFanSpeed(gladys, config, FAN_TYPES.EXTRACT, value);
  } else if (is(FEATURE.BRIGHTNESS)) {
    await setBrightness(gladys, config, value);
  } else {
    const mode = SWITCH_TYPES.find((candidate) => is(modeFeature(candidate)));
    if (!mode) {
      throw new Error(`Unknown feature ${feature.external_id}`);
    }
    await setMode(gladys, config, mode, value === 1);
  }
};

// ---- Manifest action: test the connection ---------------------------------------

prana.actions = {
  async test_connection(gladys, { config }) {
    if (!config.host) {
      throw new Error('Fill in the IP address of the Prana unit first.');
    }
    const info = await clientFor(config).getInfo();
    return {
      en: `Connected to ${info.model} (serial ${info.serial}, firmware ${info.firmware}).`,
      fr: `Connecté à ${info.model} (série ${info.serial}, firmware ${info.firmware}).`,
      de: `Verbunden mit ${info.model} (Seriennr. ${info.serial}, Firmware ${info.firmware}).`,
      es: `Conectado a ${info.model} (serie ${info.serial}, firmware ${info.firmware}).`,
    };
  },
};
