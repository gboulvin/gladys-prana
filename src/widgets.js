// -----------------------------------------------------------------------------
// Dashboard widgets: the integration's own data on the Gladys dashboard, as a
// DECLARATIVE content the core renders (no HTML, no CSS). The manifest
// `widgets` field declares the identity (key, label, icon); each entry of
// WIDGETS is keyed by that key and exposes:
//   - get(gladys, { settings, language, units, config }): the content
//   - action(gladys, { actionKey, params, settings, config }): a tapped button
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  WIDGET_COLORS,
} from '@gladysassistant/integration-sdk';
import { getRuntime, buildDevice, refresh, setMode } from './devices/prana.js';

const logger = createLogger({ name: 'widgets' });

export const PRANA_STATUS_WIDGET = 'prana_status';

const ACTIONS = { TOGGLE_BOOST: 'toggle_boost', TOGGLE_NIGHT: 'toggle_night' };

// Live tiles of the sensors the unit has, read from the discovery payload so
// the widget and the device never disagree.
const LIVE_TILES = [
  ['Temperature', 'thermometer', DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR],
  ['Humidity', 'droplet', DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR],
  ['CO2', 'wind', DEVICE_FEATURE_CATEGORIES.CO2_SENSOR],
];

const TEXT = {
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Inaccesible' },
  unknown: { en: 'Unknown', fr: 'Inconnue', de: 'Unbekannt', es: 'Desconocida' },
  supply: { en: 'Supply fan', fr: 'Soufflage', de: 'Zuluft', es: 'Impulsión' },
  extract: { en: 'Extract fan', fr: 'Extraction', de: 'Abluft', es: 'Extracción' },
  notConfigured: {
    en: 'Set the IP address in the settings',
    fr: "Renseignez l'adresse IP",
    de: 'IP-Adresse eintragen',
    es: 'Indique la dirección IP',
  },
  night: { en: 'Night mode', fr: 'Mode nuit', de: 'Nachtmodus', es: 'Modo noche' },
  boost: { en: 'Boost', fr: 'Boost', de: 'Boost', es: 'Boost' },
};

export const WIDGETS = {
  [PRANA_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${PRANA_STATUS_WIDGET}`);
      const { info, state, online } = getRuntime();
      if (!info || !state) {
        // Nothing read yet: say what to do instead of showing empty tiles.
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: TEXT.connection,
                  icon: 'wifi',
                  value: config.host ? TEXT.unknown : TEXT.notConfigured,
                  color: WIDGET_COLORS.WARNING,
                },
              ],
            },
          ],
        };
      }
      const device = buildDevice(gladys, { info, state });
      const tiles = LIVE_TILES.flatMap(([label, icon, category]) => {
        const feature = device.features.find((candidate) => candidate.category === category);
        return feature ? [{ type: 'value', label, icon, device_feature: feature.external_id }] : [];
      });
      const speedOf = (fan) => (state.modes.bound ? state.bounded : state[fan]);
      const fanValue = (fan) => (speedOf(fan).isOn ? speedOf(fan).speed : 0);
      return {
        ttl_seconds: 120,
        components: [
          ...tiles,
          {
            type: 'status',
            items: [
              {
                label: TEXT.connection,
                icon: 'wifi',
                value: online === false ? TEXT.offline : TEXT.online,
                color: online === false ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
              },
              { label: TEXT.supply, icon: 'fan', value: fanValue('supply') },
              { label: TEXT.extract, icon: 'fan', value: fanValue('extract') },
            ],
          },
          // `params` are declared HERE and sent back as-is: the handler never
          // receives user input.
          {
            type: 'button',
            label: TEXT.night,
            icon: 'moon',
            style: 'secondary',
            action: { key: ACTIONS.TOGGLE_NIGHT },
          },
          ...(info.isNeo
            ? []
            : [
                {
                  type: 'button',
                  label: TEXT.boost,
                  icon: 'zap',
                  style: 'secondary',
                  action: { key: ACTIONS.TOGGLE_BOOST },
                },
              ]),
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${PRANA_STATUS_WIDGET}.${actionKey}`);
      const mode = { [ACTIONS.TOGGLE_NIGHT]: 'night', [ACTIONS.TOGGLE_BOOST]: 'boost' }[actionKey];
      if (!mode) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const current = getRuntime().state ?? (await refresh(gladys, config));
      const state = await setMode(gladys, config, mode, !current.modes[mode]);
      const on = state.modes[mode];
      const label = TEXT[mode];
      return {
        en: `${label.en}: ${on ? 'on' : 'off'}`,
        fr: `${label.fr} : ${on ? 'activé' : 'désactivé'}`,
        de: `${label.de}: ${on ? 'an' : 'aus'}`,
        es: `${label.es}: ${on ? 'activado' : 'desactivado'}`,
      };
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of
 * waiting for the content TTL (after a (re)connection or a config update).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
