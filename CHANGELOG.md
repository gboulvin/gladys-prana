# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-13

### Added

- First version of the Prana integration: local control (IP address, no cloud) of Prana heat recovery ventilators. Supply and extract fan speeds, modes (Auto, Auto+, Winter, Night, Boost, Heater, Bound fans), display brightness, and temperature, humidity, CO2, VOC and pressure sensors.
- Scene triggers `co2_threshold_exceeded`, `mode_changed` and `device_offline`, scene actions `set_mode`, `set_fan_speed` and `refresh`, and the `prana_status` dashboard widget.
- Manifest texts and documentation in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demo devices, weather provider and example scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-prana/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-prana/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-prana/releases/tag/v1.1.0
