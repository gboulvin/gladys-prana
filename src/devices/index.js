// -----------------------------------------------------------------------------
// Device registry: the device blueprints and the helpers that dispatch the
// Gladys events to them. A blueprint exposes:
//   - key                          : short identifier (used in logs)
//   - deviceExternalId(gladys)     : the device external_id, or null while the
//     unit has not been reached yet
//   - buildDevices(gladys, config) : async, the discovery payloads. Every
//     feature carries `name`, `min`, `max`, `read_only` and `has_feedback`
//   - onPoll(gladys, config)       : periodic read
//   - onSetValue(gladys, {...})    : run a user command
//   - actions                      : manifest action handlers, by action key
//   - sceneTriggers                : keys of the manifest `scene_triggers` the
//     device fires with `gladys.publishSceneEvent`
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { prana } from './prana.js';

export const DEVICE_BLUEPRINTS = [prana];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

/** Build the discovery payload for Gladys (all devices). */
export async function buildDiscoveredDevices(gladys, config) {
  const lists = await Promise.all(DEVICE_BLUEPRINTS.map((bp) => bp.buildDevices(gladys, config)));
  return lists.flat();
}

/** Find the blueprint that owns a given device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: route the poll to the owner blueprint, at
 * the refresh interval the user chose (`poll_frequency` config, in seconds).
 * Gladys polls at most once a minute, the slower interval is applied here by
 * skipping the polls in between. Resolves `true` when the device was read.
 * A read that throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const blueprint = findBlueprintByDevice(gladys, device);
    if (!blueprint || typeof blueprint.onPoll !== 'function') {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await blueprint.onPoll(gladys, config);
    lastReads.set(device.external_id, now);
    return true;
  };
}
