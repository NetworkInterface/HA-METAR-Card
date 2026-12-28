# Changelog

## v1.0.1

- Fixed card overlap in Home Assistant Sections views (mobile and full-width) by setting `getGridOptions().rows` to `"auto"` instead of a hardcoded `4` rows.

## v1.0.0

- Initial release of `ha-metar-card` supporting any raw METAR sensor (REST, MQTT, template, or `ha_metar_weather`).
- Built-in raw METAR parser for station, obs time, wind, visibility, ceiling/clouds, temp/dew point, RH, altimeter (`A`/`Q`), Density Altitude, CAVOK, and remarks.
- Unit system selector: Aviation — US / FAA, Aviation — ICAO / Intl, US Customary, Metric, and Sensor Default.
- Live header clock, station ICAO code, and FAA flight category pill (`VFR`, `MVFR`, `IFR`, `LIFR`).
- Core aviation rows: Wind, Visibility (SM/km/m), Ceiling (ft/m), Temperature (`°F / °C`), Dew Point (`°F / °C`), Altimeter (`inHg`), and Density Altitude (`ft`).
- Built-in visual config editor (`ha-metar-card-editor`) with toggle switches for all 20+ core and optional METAR fields (RH, Weather Condition, Cloud Layers, CAVOK, Runways, Trend, TAF, Auto Indicator, Decoded/Raw Remarks, Inline Raw METAR, Observation Time).
- Automatic stale-observation indicator (`Obs` row appears in amber when older than `stale_minutes`).
