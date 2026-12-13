// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` (key, fields, outputs) and handled
// here by the same key; index.js registers them with `gladys.onSceneAction`.
//
// A scene action never fires the scene trigger of its own effect (the device
// module reads back silently after a command): a scene bound to that trigger
// would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { refresh, setFanSpeed, setMode } from './devices/prana.js';

const logger = createLogger({ name: 'scenes' });

const outputsOf = (state) => {
  const outputs = {};
  if (state.co2 !== null) {
    outputs.co2 = state.co2;
  }
  if (state.insideTemperature !== null) {
    outputs.temperature = state.insideTemperature;
  }
  if (state.humidity !== null) {
    outputs.humidity = state.humidity;
  }
  return outputs;
};

export const SCENE_ACTIONS = {
  async set_mode(gladys, { fields, config }) {
    logger.info(`Scene action set_mode <- ${fields.mode} ${fields.enabled}`);
    const state = await setMode(gladys, config, fields.mode, fields.enabled !== false);
    return { enabled: state.modes[fields.mode] };
  },

  async set_fan_speed(gladys, { fields, config }) {
    logger.info(`Scene action set_fan_speed <- ${fields.fan} ${fields.speed}`);
    const speed = Number(fields.speed);
    if (!Number.isFinite(speed)) {
      throw new Error('The speed must be a number');
    }
    await setFanSpeed(gladys, config, fields.fan ?? 'both', speed);
    return { speed: Math.round(speed) };
  },

  async refresh(gladys, { config }) {
    logger.info('Scene action refresh');
    // A read, not a command: changes it reveals fire their triggers as usual.
    return outputsOf(await refresh(gladys, config));
  },
};
