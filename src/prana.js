// -----------------------------------------------------------------------------
// Client of the Prana local HTTP API (plain HTTP on the LAN, port 80).
//
// Endpoints, as used by the `prana-api-client` library behind the Home
// Assistant integration:
//   GET  /info                  static data (serial number, model, label)
//   GET  /getState              full state (fans, modes, sensors)
//   POST /setSpeed              { speed, fanType }      speed = steps * 10
//   POST /setSpeedIsOn          { value, fanType }
//   POST /setSwitch             { switchType, value }
//   POST /setBrightness         { brightness }          0 or 2 ** (level - 1)
//
// `fetch` is injectable so the tests never touch the network.
// -----------------------------------------------------------------------------

export const FAN_TYPES = { SUPPLY: 'supply', EXTRACT: 'extract', BOUNDED: 'bounded' };

// On/off modes of /setSwitch. A Prana Neo has neither `heater` nor `boost`.
export const SWITCH_TYPES = ['auto', 'auto_plus', 'winter', 'night', 'boost', 'heater', 'bound'];

export const PRANA_NEO_MODEL_ID = 5;
export const BRIGHTNESS_MAX_LEVEL = 6;
const DEFAULT_MAX_SPEED = 6;
const SPEED_SCALE = 10;
const DEFAULT_TIMEOUT_MS = 10_000;

const MODEL_NAMES = {
  '2:0': 'Prana 150',
  '2:1': 'Prana 200C',
  '2:2': 'Prana 200G',
  '2:3': 'Prana 162',
  '2:4': 'Prana 212C',
  '2:5': 'Prana 212G',
  4: 'Prana 340',
  5: 'Prana Neo',
};

const toInt = (value) => {
  if (typeof value === 'boolean' || value === null || value === undefined) {
    return null;
  }
  const number = typeof value === 'string' ? Number.parseInt(value.trim(), 0) : Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
};

// The firmware reports temperatures in tenths of a degree.
const toTemperature = (value) =>
  typeof value === 'number' && Number.isFinite(value) ? value / 10 : null;

/** Normalize the `/info` payload. */
export function parseInfo(data = {}) {
  const modelId = toInt(data.pranaModel) ?? 0;
  const subtypeId = toInt(data.pranaSubtype) ?? 0;
  return {
    serial: String(data.manufactureId ?? '').trim(),
    label: String(data.label ?? '').trimEnd(),
    modelId,
    isNeo: modelId === PRANA_NEO_MODEL_ID,
    model: MODEL_NAMES[`${modelId}:${subtypeId}`] ?? MODEL_NAMES[modelId] ?? 'Prana',
    firmware: toInt(data.fwVersion) ?? 0,
  };
}

function parseFan(data = {}) {
  const rawMax = toInt(data.max_speed) ?? 0;
  const rawSpeed = toInt(data.speed) ?? 0;
  const tenths = rawMax >= SPEED_SCALE;
  return {
    // The firmware reports the maximum in tenths ("70" = 7 steps), and the
    // speed in the same unit; a maximum below 10 means steps already.
    maxSpeed: (tenths ? Math.floor(rawMax / SPEED_SCALE) : rawMax) || null,
    speed: tenths ? Math.round(rawSpeed / SPEED_SCALE) : rawSpeed,
    isOn: data.is_on === true,
  };
}

/**
 * Normalize the `/getState` payload. A sensor the unit does not report is
 * `null`, so "not supported" stays distinct from a real value.
 */
export function parseState(data = {}) {
  return {
    supply: parseFan(data.supply),
    extract: parseFan(data.extract),
    bounded: parseFan(data.bounded),
    modes: Object.fromEntries(SWITCH_TYPES.map((type) => [type, data[type] === true])),
    brightness: toInt(data.brightness) ?? 0,
    insideTemperature: toTemperature(data.inside_temperature),
    outsideTemperature: toTemperature(data.outside_temperature),
    humidity: toInt(data.humidity),
    co2: toInt(data.co2),
    voc: toInt(data.voc),
    pressure: toInt(data.air_pressure),
  };
}

/** Highest speed step of the unit (steps are 1..max). */
export function maxSpeedOf(state) {
  return state?.bounded.maxSpeed ?? state?.supply.maxSpeed ?? DEFAULT_MAX_SPEED;
}

export class PranaClient {
  /**
   * @param {string} host IP address or hostname of the unit
   * @param {{ fetch?: typeof fetch, timeoutMs?: number }} [options]
   */
  constructor(host, { fetch: fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
    // Only a bare host: a path or a scheme typed by mistake would redirect the
    // requests elsewhere.
    this.host = String(host ?? '')
      .trim()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    if (!this.host) {
      throw new Error('No Prana host configured');
    }
    this.baseUrl = `http://${this.host}`;
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async #request(method, path, body) {
    let response;
    try {
      response = await this.fetch(`${this.baseUrl}${path}`, {
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      throw new Error(`Cannot reach the Prana unit at ${this.host}: ${err.message}`, {
        cause: err,
      });
    }
    if (!response.ok) {
      throw new Error(`${method} ${path} failed with HTTP ${response.status}`);
    }
    return response;
  }

  async #getJson(path) {
    const response = await this.#request('GET', path);
    // The firmware does not always send a JSON content type: parse the text.
    let data;
    try {
      data = JSON.parse(await response.text());
    } catch (err) {
      throw new Error(`Invalid JSON from ${path}`, { cause: err });
    }
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error(`Unexpected answer from ${path}`);
    }
    return data;
  }

  async getInfo() {
    return parseInfo(await this.#getJson('/info'));
  }

  async getState() {
    return parseState(await this.#getJson('/getState'));
  }

  /** Set a motor speed, in steps (1..max). */
  async setSpeed(fanType, steps) {
    await this.#request('POST', '/setSpeed', { speed: steps * SPEED_SCALE, fanType });
  }

  async setSpeedIsOn(fanType, isOn) {
    await this.#request('POST', '/setSpeedIsOn', { value: isOn, fanType });
  }

  async setSwitch(switchType, value) {
    if (!SWITCH_TYPES.includes(switchType)) {
      throw new Error(`Unknown Prana mode: ${switchType}`);
    }
    await this.#request('POST', '/setSwitch', { switchType, value });
  }

  /** Display brightness level, 0 (off) to 6. */
  async setBrightness(level) {
    if (!Number.isInteger(level) || level < 0 || level > BRIGHTNESS_MAX_LEVEL) {
      throw new Error(`Brightness must be between 0 and ${BRIGHTNESS_MAX_LEVEL}`);
    }
    await this.#request('POST', '/setBrightness', {
      brightness: level === 0 ? 0 : 2 ** (level - 1),
    });
  }
}
