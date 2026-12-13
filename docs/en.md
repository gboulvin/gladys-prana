# Prana

Control your Prana heat recovery ventilator from Gladys, locally: fan speeds, modes, temperature, humidity, CO2, VOC and pressure. No account and no cloud: the integration talks directly to the unit over your home network.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Prana** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Give your Prana unit a fixed IP address in your router.
2. Open the **Configuration** tab, enter the **IP address** and save.
3. Use **Test the connection** to check that the unit answers.
4. Optional: the **refresh interval** (one minute minimum) and the **CO2 alert threshold** (1000 ppm by default).

## Usage

Open the **Discovery** tab and add the unit. It brings:

- the **supply** and **extract** fan speeds (0 turns a fan off);
- the modes **Auto**, **Auto+**, **Winter**, **Night**, **Boost**, **Heater** and **Bound fans** (a Prana Neo has neither Boost nor Heater);
- the **display brightness** (0 to 6);
- the sensors your model has: inside and outside temperature, humidity, CO2, VOC and air pressure.

## Scenes and dashboards

**Triggers**: _CO2 threshold exceeded_ (fires once when the level crosses the threshold of the configuration), _Mode changed_ (from the remote, the app or the unit; filter by mode) and _Unit unreachable_.

**Actions**: _Set a mode_, _Set the fan speed_ (supply, extract or both) and _Read the unit now_, which returns the CO2, temperature and humidity for the next actions of the scene.

**Widget**: _Prana ventilation_ shows live CO2, temperature and humidity, the connection and the fan speeds, with Night and Boost buttons.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-prana/issues).
