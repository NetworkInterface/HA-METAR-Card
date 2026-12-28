# HA METAR Card

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://github.com/hacs/integration)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.1-blue.svg)](CHANGELOG.md)

A clean, native-styled Home Assistant Lovelace card for **any sensor that provides a raw METAR string** (REST, MQTT, template sensors, or integrations such as `ha_metar_weather`). Displays live time, station ICAO code, color-coded FAA flight category (`VFR` / `MVFR` / `IFR` / `LIFR`), wind, visibility, ceiling, temperature, dew point, altimeter, Density Altitude, and toggleable extra METAR fields—with a built-in visual config editor.

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=NetworkInterface&repository=HA-METAR-Card&category=plugin)

> [!IMPORTANT]
> **Not for aviation navigation or flight planning.** Displayed METAR data, flight categories, and Density Altitude calculations are for informational purposes only. Always consult official aviation weather sources and certified flight planning tools before flying.

![HA METAR Card screenshot](https://github.com/user-attachments/assets/5c52539a-6c09-4275-8fdc-9410aa646fb6)

## Features

- **FAA Flight Category Pill**: Automatically computed from ceiling and visibility (`VFR` green, `MVFR` blue, `IFR` red, `LIFR` magenta).
- **Density Altitude**: Calculated from field elevation, altimeter, and OAT.
- **Works with any raw METAR sensor**: Point `raw_metar_entity` at any sensor whose state is a raw METAR string—wind, visibility, ceiling, cloud layers, temp, dew point, RH, altimeter, Density Altitude, CAVOK, obs time, and remarks are parsed directly. Also auto-detects individual `sensor.metar_<station>_*` sensors if you use `ha_metar_weather`.
- **Every field toggleable**: Turn any header or data row on/off in the Home Assistant visual card editor or YAML.
- **Stale observation warning**: Optional `Obs` row that stays hidden when fresh and appears in amber when older than 75 minutes (configurable).
- **Tap for raw METAR**: Clicking the card opens Home Assistant's `more-info` dialog for the raw METAR sensor.

## Prerequisites

Any Home Assistant sensor whose state is a raw METAR string (for example, a REST sensor pulling from `aviationweather.gov`, an MQTT sensor, a template sensor, or an integration like [METAR Weather](https://github.com/smkrv/ha-metar-weather)).

## Installation

### HACS / Marketplace (Recommended)

1. Open **HACS** (or **Settings → Marketplace** on HA 2026.11+).
2. Add this repository as a **Custom Repository** (category: **Dashboard** / **Lovelace**):
   `https://github.com/NetworkInterface/HA-METAR-Card`
3. Install **HA METAR Card** and reload your browser (`Ctrl+Shift+R`).

### Manual

1. Download [`ha-metar-card.js`](ha-metar-card.js) to `/config/www/ha-metar-card.js`.
2. Go to **Settings → Dashboards → (⋮) → Resources → Add Resource**:
   - **URL**: `/local/ha-metar-card.js`
   - **Resource type**: `JavaScript Module`
3. Hard-refresh your browser (`Ctrl+Shift+R`).

## Minimal Configuration

### Any Raw METAR Sensor

```yaml
type: custom:ha-metar-card
raw_metar_entity: sensor.my_airport_metar
elevation_ft: 13
```

### With `ha_metar_weather` (auto-derived entities)

```yaml
type: custom:ha-metar-card
station: KSFO
elevation_ft: 13
```

## All Configuration Options

All options are also editable in the Home Assistant visual card editor.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `raw_metar_entity` | string | `sensor.metar_<station>_raw_metar` | Any HA sensor whose state is a raw METAR string. Used to parse all core fields when individual sensors are not present. |
| `station` | string | `KSFO` | Airport ICAO code (optional if present in the raw METAR string; also auto-derives `sensor.metar_<station>_*` entities). |
| `elevation_ft` | number | `13` (KSFO) / `0` | Airport field elevation in feet (used for Density Altitude). |
| `unit_system` | `"aviation"` \| `"icao"` \| `"us"` \| `"metric"` \| `"sensor"` | `"aviation"` | Unit preset: US/FAA Aviation (`kt`, `SM`, `ft`, `inHg`), ICAO/Intl Aviation (`kt`, `km`, `ft`, `hPa`), US (`mph`, `mi`, `ft`, `inHg`), Metric (`km/h`, `km`, `m`, `hPa`), or native sensor units. |
| `time_format` | `"24"` \| `"12"` | `"24"` | Clock display format. |
| `time_zone` | string | local | Optional IANA timezone (e.g. `America/Los_Angeles`). |
| `temp_format` | `"both"` \| `"F"` \| `"C"` | `"both"` | Temperature & dew point units (`47°F / 8°C`, `47°F`, or `8°C`). |
| `show_clock` | boolean | `true` | Show live `HH:MM:SS` clock in header. |
| `show_station` | boolean | `true` | Show station ICAO code in header. |
| `show_flight_category` | boolean | `true` | Show FAA flight category pill (`VFR`/`MVFR`/`IFR`/`LIFR`). |
| `show_wind` | boolean | `true` | Show wind speed/direction/gust (`calm` when < 1 kt). |
| `show_visibility` | boolean | `true` | Show visibility in SM (`10+ SM` when ≥ 10). |
| `show_ceiling` | boolean | `true` | Show lowest `BKN`/`OVC`/`VV` ceiling in ft (`CLR` / `Unlim`). |
| `show_temperature` | boolean | `true` | Show temperature. |
| `show_dew_point` | boolean | `true` | Show dew point. |
| `show_altimeter` | boolean | `true` | Show altimeter in `inHg`. |
| `show_density_altitude` | boolean | `true` | Show computed Density Altitude in ft. |
| `show_obs_time` | boolean | `true` | Show observation timestamp (`HH:MMZ (Xm ago)`). |
| `obs_time_only_when_stale` | boolean | `true` | Hide `Obs` row unless older than `stale_minutes`. |
| `stale_minutes` | number | `75` | Minutes before observation is marked stale (amber). |
| `show_humidity` | boolean | `false` | Show relative humidity (`%`). |
| `show_weather_condition` | boolean | `false` | Show METAR weather condition (e.g. `Clear`). |
| `show_cloud_layers` | boolean | `false` | Show full cloud layers summary text. |
| `show_cavok` | boolean | `false` | Show CAVOK status. |
| `show_runways` | boolean | `false` | Show runway state. |
| `show_trend` | boolean | `false` | Show METAR trend. |
| `show_taf` | boolean | `false` | Show TAF issue timestamp. |
| `show_auto_indicator` | boolean | `false` | Show auto/manual indicator. |
| `show_remarks` | boolean | `false` | Show `RMK` section from raw METAR. |
| `remarks_format` | `"decoded"` \| `"raw"` | `"decoded"` | Plain-English decoded remarks or raw `RMK` text. |
| `show_raw_metar` | boolean | `false` | Show raw METAR string inline. |

## Custom Entity Overrides

By default, entities are resolved from `station` (e.g. `sensor.metar_ksfo_raw_metar`). You can override any of these keys in YAML if your entity IDs differ:

`raw_metar_entity`, `cloud_layers_entity`, `cloud_state_entity`, `cloud_height_entity`, `visibility_entity`, `wind_speed_entity`, `wind_direction_entity`, `wind_gust_entity`, `wind_variable_entity`, `temperature_entity`, `dew_point_entity`, `humidity_entity`, `pressure_entity`, `weather_condition_entity`, `cavok_entity`, `taf_entity`, `trend_entity`, `runways_entity`, `auto_indicator_entity`.

## License

MIT
