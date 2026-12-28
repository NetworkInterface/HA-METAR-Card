const CARD_VERSION = "1.0.1";

const DEFAULT_CONFIG = {
  station: "KSFO",
  elevation_ft: 13,
  unit_system: "aviation",
  time_format: "24",
  temp_format: "both",
  remarks_format: "decoded",
  stale_minutes: 75,
  // Header toggles
  show_clock: true,
  show_station: true,
  show_flight_category: true,
  // Core rows (on by default)
  show_wind: true,
  show_visibility: true,
  show_ceiling: true,
  show_temperature: true,
  show_dew_point: true,
  show_altimeter: true,
  show_density_altitude: true,
  show_obs_time: true,
  obs_time_only_when_stale: true,
  // Additional METAR fields (off by default)
  show_humidity: false,
  show_weather_condition: false,
  show_cloud_layers: false,
  show_cavok: false,
  show_taf: false,
  show_trend: false,
  show_runways: false,
  show_auto_indicator: false,
  show_remarks: false,
  show_raw_metar: false,
};

const FIELD_ROWS = [
  { key: "show_wind", id: "wind", label: "Wind" },
  { key: "show_visibility", id: "vis", label: "Vis" },
  { key: "show_ceiling", id: "ceil", label: "Ceil" },
  { key: "show_cloud_layers", id: "clouds", label: "Clouds", wrap: true },
  { key: "show_weather_condition", id: "cond", label: "Cond" },
  { key: "show_temperature", id: "temp", label: "Temp" },
  { key: "show_dew_point", id: "dew", label: "Dew" },
  { key: "show_humidity", id: "hum", label: "RH" },
  { key: "show_altimeter", id: "alt", label: "Alt" },
  { key: "show_density_altitude", id: "da", label: "DA" },
  { key: "show_cavok", id: "cavok", label: "CAVOK" },
  { key: "show_runways", id: "runways", label: "Runway", wrap: true },
  { key: "show_trend", id: "trend", label: "Trend" },
  { key: "show_taf", id: "taf", label: "TAF" },
  { key: "show_auto_indicator", id: "auto", label: "Auto" },
  { key: "show_remarks", id: "rmk", label: "Rmk", wrap: true, muted: true },
  { key: "show_raw_metar", id: "raw", label: "METAR", wrap: true, mono: true },
  { key: "show_obs_time", id: "obs", label: "Obs", obs: true },
];

class MetarMatrixCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._timer = null;
    this._hass = null;
    this._rendered = false;
    this._lastSig = null;
    this._lastObsMinute = -1;
  }

  static getStubConfig() {
    return {
      station: "KSFO",
      elevation_ft: 13,
      time_format: "24",
      temp_format: "both",
    };
  }

  static getConfigElement() {
    return document.createElement("ha-metar-card-editor");
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const station = String(config.station || DEFAULT_CONFIG.station).trim().toUpperCase();
    const stn = station.toLowerCase();
    const bool = (key) => (config[key] === undefined ? DEFAULT_CONFIG[key] : Boolean(config[key]));

    const defaultElev = station === "KSFO" ? 13 : 0;
    const elevNum = config.elevation_ft !== undefined && config.elevation_ft !== "" ? Number(config.elevation_ft) : defaultElev;

    this._config = {
      station,
      elevation_ft: Number.isFinite(elevNum) ? elevNum : defaultElev,
      unit_system: String(config.unit_system || DEFAULT_CONFIG.unit_system),
      time_zone: config.time_zone || undefined,
      time_format: String(config.time_format || DEFAULT_CONFIG.time_format),
      temp_format: String(config.temp_format || DEFAULT_CONFIG.temp_format),
      remarks_format: String(config.remarks_format || DEFAULT_CONFIG.remarks_format),
      stale_minutes: Number.isFinite(Number(config.stale_minutes)) ? Number(config.stale_minutes) : DEFAULT_CONFIG.stale_minutes,
      // Toggles
      show_clock: bool("show_clock"),
      show_station: bool("show_station"),
      show_flight_category: bool("show_flight_category"),
      show_wind: bool("show_wind"),
      show_visibility: bool("show_visibility"),
      show_ceiling: bool("show_ceiling"),
      show_temperature: bool("show_temperature"),
      show_dew_point: bool("show_dew_point"),
      show_altimeter: bool("show_altimeter"),
      show_density_altitude: bool("show_density_altitude"),
      show_humidity: bool("show_humidity"),
      show_weather_condition: bool("show_weather_condition"),
      show_cloud_layers: bool("show_cloud_layers"),
      show_cavok: bool("show_cavok"),
      show_taf: bool("show_taf"),
      show_trend: bool("show_trend"),
      show_runways: bool("show_runways"),
      show_auto_indicator: bool("show_auto_indicator"),
      show_remarks: bool("show_remarks"),
      show_raw_metar: bool("show_raw_metar"),
      show_obs_time: bool("show_obs_time"),
      obs_time_only_when_stale: bool("obs_time_only_when_stale"),
      // METAR Weather integration entities (auto-derived from station, overridable)
      raw_metar_entity: config.raw_metar_entity || `sensor.metar_${stn}_raw_metar`,
      cloud_layers_entity: config.cloud_layers_entity || `sensor.metar_${stn}_cloud_layers`,
      cloud_state_entity: config.cloud_state_entity || `sensor.metar_${stn}_cloud_coverage_state`,
      cloud_height_entity: config.cloud_height_entity || `sensor.metar_${stn}_cloud_coverage_height`,
      visibility_entity: config.visibility_entity || `sensor.metar_${stn}_visibility`,
      wind_speed_entity: config.wind_speed_entity || `sensor.metar_${stn}_wind_speed`,
      wind_direction_entity: config.wind_direction_entity || `sensor.metar_${stn}_wind_direction`,
      wind_gust_entity: config.wind_gust_entity || `sensor.metar_${stn}_wind_gust`,
      wind_variable_entity: config.wind_variable_entity || `sensor.metar_${stn}_wind_variable_direction`,
      temperature_entity: config.temperature_entity || `sensor.metar_${stn}_temperature`,
      dew_point_entity: config.dew_point_entity || `sensor.metar_${stn}_dew_point`,
      humidity_entity: config.humidity_entity || `sensor.metar_${stn}_relative_humidity`,
      pressure_entity: config.pressure_entity || `sensor.metar_${stn}_pressure`,
      weather_condition_entity: config.weather_condition_entity || `sensor.metar_${stn}_weather_condition`,
      cavok_entity: config.cavok_entity || `sensor.metar_${stn}_cavok`,
      taf_entity: config.taf_entity || `sensor.metar_${stn}_taf`,
      trend_entity: config.trend_entity || `sensor.metar_${stn}_trend`,
      runways_entity: config.runways_entity || `sensor.metar_${stn}_all_runways_state`,
      auto_indicator_entity: config.auto_indicator_entity || `sensor.metar_${stn}_auto_indicator`,
    };

    this._watchedEntities = [
      this._config.raw_metar_entity,
      this._config.cloud_layers_entity,
      this._config.cloud_state_entity,
      this._config.cloud_height_entity,
      this._config.visibility_entity,
      this._config.wind_speed_entity,
      this._config.wind_direction_entity,
      this._config.wind_gust_entity,
      this._config.wind_variable_entity,
      this._config.temperature_entity,
      this._config.dew_point_entity,
      this._config.humidity_entity,
      this._config.pressure_entity,
      this._config.weather_condition_entity,
      this._config.cavok_entity,
      this._config.taf_entity,
      this._config.trend_entity,
      this._config.runways_entity,
      this._config.auto_indicator_entity,
    ].filter(Boolean);

    this._lastSig = null;
    this._renderShell();
    this._resetTimer();
    this._updateAll();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered) this._renderShell();
    const sig = this._watchedEntities
      .map((id) => hass.states[id]?.last_updated || "")
      .join("|");
    if (sig !== this._lastSig) {
      this._lastSig = sig;
      this._updateData();
    }
  }

  connectedCallback() {
    this._updateClock();
    this._resetTimer();
  }

  disconnectedCallback() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  _resetTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    if (!this.isConnected || !this._config) return;
    if (this._config.show_clock) {
      this._timer = setInterval(() => this._updateClock(), 250);
    } else if (this._config.show_obs_time) {
      this._timer = setInterval(() => this._updateObs(), 30000);
    }
  }

  _getStateObj(entityId) {
    if (!this._hass || !entityId) return null;
    return this._hass.states[entityId] || null;
  }

  _isValid(stateObj) {
    if (!stateObj) return false;
    const s = String(stateObj.state || "").toLowerCase();
    return s !== "" && s !== "unknown" && s !== "unavailable" && s !== "none";
  }

  _numVal(entityId) {
    const obj = this._getStateObj(entityId);
    if (!this._isValid(obj)) return null;
    const n = Number(obj.state);
    return Number.isFinite(n) ? n : null;
  }

  _parseRawMetar() {
    const rawObj = this._getStateObj(this._config.raw_metar_entity);
    if (!this._isValid(rawObj)) return null;
    const raw = String(rawObj.state || "").trim();
    if (!raw) return null;
    const body = raw.split(/\bRMK\b/)[0].trim();
    const res = {
      raw,
      station: null,
      obsIso: rawObj.attributes?.last_update || null,
      wind: null,
      visMiles: null,
      visUnit: "mi",
      visRaw: null,
      cavok: /\bCAVOK\b/.test(body),
      clouds: [],
      tempC: null,
      dewC: null,
      altInHg: null,
      altHpa: null,
      altUnit: "inHg",
    };

    const stnMatch = body.match(/^(?:METAR\s+|SPECI\s+)?([A-Z0-9]{4})\b/);
    if (stnMatch) res.station = stnMatch[1];

    if (!res.obsIso) {
      const timeMatch = body.match(/\b(\d{2})(\d{2})(\d{2})Z\b/);
      if (timeMatch) {
        const now = new Date();
        const day = parseInt(timeMatch[1], 10);
        const hr = parseInt(timeMatch[2], 10);
        const min = parseInt(timeMatch[3], 10);
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day, hr, min, 0));
        if (d.getTime() - now.getTime() > 86400000 * 15) {
          d.setUTCMonth(d.getUTCMonth() - 1);
        }
        res.obsIso = d.toISOString();
      }
    }

    const windMatch = body.match(/\b(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)\b/);
    if (windMatch) {
      const dir = windMatch[1] === "VRB" ? "VRB" : parseInt(windMatch[1], 10);
      const speed = parseInt(windMatch[2], 10);
      const gust = windMatch[3] ? parseInt(windMatch[3], 10) : null;
      const unitMap = { KT: "kt", MPS: "m/s", KMH: "km/h" };
      res.wind = { dir, speed, gust, unit: unitMap[windMatch[4]] || "kt" };
    }

    if (res.cavok) {
      res.visMiles = 10;
      res.visRaw = 10;
      res.visUnit = "km";
    } else {
      const smMatch = body.match(/\b(P|M)?(?:(\d+)\s+)?(\d+)\/(\d+)SM\b|\b(P|M)?(\d+)SM\b/);
      if (smMatch) {
        let mi;
        if (smMatch[6] !== undefined) {
          mi = parseFloat(smMatch[6]);
        } else {
          const whole = smMatch[2] ? parseFloat(smMatch[2]) : 0;
          mi = whole + parseFloat(smMatch[3]) / parseFloat(smMatch[4]);
        }
        res.visMiles = mi;
        res.visRaw = mi;
        res.visUnit = "mi";
      } else {
        const mMatch = body.match(/\b(\d{4})\b(?=\s+(?:R\d|FEW|SCT|BKN|OVC|VV|NSC|SKC|CLR|NCD|M?\d{2}\/M?\d{2}|[+-]?(?:RA|SN|BR|FG|HZ|FU|TS|DZ|SH)))/);
        if (mMatch) {
          const meters = parseInt(mMatch[1], 10);
          res.visRaw = meters;
          res.visUnit = "m";
          res.visMiles = meters >= 9999 ? 10 : meters / 1609.344;
        }
      }
    }

    for (const cm of body.matchAll(/\b(FEW|SCT|BKN|OVC|VV)(\d{3})\b/g)) {
      res.clouds.push({ code: cm[1], feet: parseInt(cm[2], 10) * 100 });
    }

    const exactT = raw.match(/\bRMK\b.*\bT([01])(\d{3})([01])(\d{3})\b/);
    if (exactT) {
      res.tempC = (exactT[1] === "1" ? -1 : 1) * (parseInt(exactT[2], 10) / 10);
      res.dewC = (exactT[3] === "1" ? -1 : 1) * (parseInt(exactT[4], 10) / 10);
    } else {
      const tdMatch = body.match(/\b(M?)(\d{2})\/(M?)(\d{2})\b/);
      if (tdMatch) {
        res.tempC = (tdMatch[1] === "M" ? -1 : 1) * parseInt(tdMatch[2], 10);
        res.dewC = (tdMatch[3] === "M" ? -1 : 1) * parseInt(tdMatch[4], 10);
      }
    }

    const altA = body.match(/\bA(\d{4})\b/);
    const altQ = body.match(/\bQ(\d{4})\b/);
    if (altA) {
      res.altInHg = parseInt(altA[1], 10) / 100;
      res.altHpa = res.altInHg * 33.86389;
      res.altUnit = "inHg";
    } else if (altQ) {
      res.altHpa = parseInt(altQ[1], 10);
      res.altInHg = res.altHpa * 0.02952998;
      res.altUnit = "hPa";
    }

    return res;
  }

  _getCeilingInfo(parsed) {
    const layersObj = this._getStateObj(this._config.cloud_layers_entity);
    const ceilingCodes = new Set(["broken", "bkn", "overcast", "ovc", "vertical_visibility", "vv"]);
    let lowestCeiling = null;
    let hasAnyClouds = false;

    const layers = layersObj?.attributes?.layers;
    if (Array.isArray(layers) && layers.length > 0) {
      for (const layer of layers) {
        const cov = String(layer?.coverage || "").toLowerCase();
        const h = layer?.height != null ? Number(layer.height) : null;
        if (cov && !["clr", "clear", "clear_sky", "skc", "ncd", "cavok", "no_significant", "none"].includes(cov)) {
          hasAnyClouds = true;
        }
        if (ceilingCodes.has(cov) && Number.isFinite(h)) {
          if (lowestCeiling === null || h < lowestCeiling) {
            lowestCeiling = h;
          }
        }
      }
    }

    if (lowestCeiling === null) {
      const stateObj = this._getStateObj(this._config.cloud_state_entity);
      const heightObj = this._getStateObj(this._config.cloud_height_entity);
      let heightVal = this._numVal(this._config.cloud_height_entity);
      const cov = String(stateObj?.state || "").toLowerCase();
      if (ceilingCodes.has(cov) && heightVal !== null) {
        const unit = String(heightObj?.attributes?.unit_of_measurement || "ft").toLowerCase();
        if (unit === "m" || unit === "meters") heightVal = heightVal * 3.28084;
        lowestCeiling = heightVal;
      }
    }

    if (lowestCeiling === null) {
      const raw = String(this._getStateObj(this._config.raw_metar_entity)?.state || "");
      const matches = raw.matchAll(/\b(BKN|OVC|VV)(\d{3})\b/g);
      for (const m of matches) {
        const ft = parseInt(m[2], 10) * 100;
        if (Number.isFinite(ft) && (lowestCeiling === null || ft < lowestCeiling)) {
          lowestCeiling = ft;
        }
      }
    }

    if (lowestCeiling !== null) {
      const text =
        this._config.unit_system === "metric"
          ? `${Math.round(lowestCeiling * 0.3048)} m`
          : `${Math.round(lowestCeiling)} ft`;
      return { feet: lowestCeiling, text };
    }
    return { feet: null, text: hasAnyClouds ? "Unlim" : "CLR" };
  }

  _getVisibilityInfo(parsed) {
    const obj = this._getStateObj(this._config.visibility_entity);
    let vis = this._numVal(this._config.visibility_entity);
    let unit = String(obj?.attributes?.unit_of_measurement || "mi").toLowerCase();
    const sys = this._config.unit_system;

    if (vis === null && parsed?.visRaw !== null && parsed?.visRaw !== undefined) {
      vis = parsed.visRaw;
      unit = parsed.visUnit;
    }
    if (vis === null) return { miles: null, text: sys === "metric" || sys === "icao" ? "-- km" : sys === "us" ? "-- mi" : "-- SM" };

    let miles = vis;
    if (unit === "km") miles = vis * 0.621371;
    else if (unit === "m") miles = vis >= 9999 ? 10 : vis / 1609.344;

    const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

    if (sys === "metric" || sys === "icao") {
      const km = miles * 1.609344;
      return { miles, text: km >= 10 ? "10+ km" : `${fmtNum(km)} km` };
    }
    if (sys === "us") {
      return { miles, text: miles >= 10 ? "10+ mi" : `${fmtNum(miles)} mi` };
    }
    if (sys === "aviation") {
      return { miles, text: miles >= 10 ? "10+ SM" : `${fmtNum(miles)} SM` };
    }
    if (unit === "m") return { miles, text: vis >= 9999 ? "10+ km" : `${Math.round(vis)} m` };
    if (unit === "km") return { miles, text: vis >= 10 ? "10+ km" : `${fmtNum(vis)} km` };
    return { miles, text: vis >= 10 ? "10+ SM" : `${fmtNum(vis)} SM` };
  }

  _getFlightCategory(ceilFeet, visMiles) {
    const rank = { VFR: 0, MVFR: 1, IFR: 2, LIFR: 3 };
    let cat = "VFR";
    const worsen = (c) => {
      if (rank[c] > rank[cat]) cat = c;
    };

    if (ceilFeet !== null) {
      if (ceilFeet < 500) worsen("LIFR");
      else if (ceilFeet < 1000) worsen("IFR");
      else if (ceilFeet <= 3000) worsen("MVFR");
    }
    if (visMiles !== null) {
      if (visMiles < 1) worsen("LIFR");
      else if (visMiles < 3) worsen("IFR");
      else if (visMiles <= 5) worsen("MVFR");
    }

    const colors = {
      VFR: "#22c55e",
      MVFR: "#3b82f6",
      IFR: "#ef4444",
      LIFR: "#d946ef",
    };
    return { label: cat, color: colors[cat] || "#22c55e" };
  }

  _toKnots(val, rawUnit) {
    const u = String(rawUnit || "kt").toLowerCase();
    if (u === "mph") return val * 0.868976;
    if (u === "km/h" || u === "kph") return val * 0.539957;
    if (u === "m/s") return val * 1.94384;
    return val;
  }

  _convertWind(val, rawUnit) {
    const sys = this._config.unit_system;
    if (sys === "sensor") {
      const u = rawUnit === "kn" ? "kt" : rawUnit || "kt";
      return { val, unit: u };
    }
    const kt = this._toKnots(val, rawUnit);
    if (sys === "us") return { val: kt * 1.15078, unit: "mph" };
    if (sys === "metric") return { val: kt * 1.852, unit: "km/h" };
    return { val: kt, unit: "kt" };
  }

  _getWindText(parsed) {
    let rawSpeed = this._numVal(this._config.wind_speed_entity);
    let dir = this._numVal(this._config.wind_direction_entity);
    let rawGust = this._numVal(this._config.wind_gust_entity);
    let rawUnit = this._getStateObj(this._config.wind_speed_entity)?.attributes?.unit_of_measurement || "kt";
    let isVrb = false;

    if (rawSpeed === null && parsed?.wind) {
      rawSpeed = parsed.wind.speed;
      dir = parsed.wind.dir === "VRB" ? null : parsed.wind.dir;
      isVrb = parsed.wind.dir === "VRB";
      rawGust = parsed.wind.gust;
      rawUnit = parsed.wind.unit;
    }

    if (rawSpeed === null) return "--";
    if (this._toKnots(rawSpeed, rawUnit) < 1) return "calm";

    const spd = this._convertWind(rawSpeed, rawUnit);
    const speedInt = Math.round(spd.val);
    const gustConv = rawGust !== null ? this._convertWind(rawGust, rawUnit).val : null;
    const gustPart = gustConv !== null && gustConv > spd.val ? `G${Math.round(gustConv)}` : "";
    const varObj = this._getStateObj(this._config.wind_variable_entity);
    const normDir = dir !== null ? (Math.round(dir) % 360 === 0 ? 360 : Math.round(dir) % 360) : null;
    const dirPart =
      normDir !== null
        ? `${String(normDir).padStart(3, "0")}°`
        : isVrb || this._isValid(varObj)
          ? "VRB"
          : "";

    return `${dirPart ? dirPart + " " : ""}${speedInt}${gustPart} ${spd.unit}`;
  }

  _formatTemp(stateObj, fallbackC = null) {
    const fmt = this._config.temp_format;
    let c = null;
    let f = null;

    if (this._isValid(stateObj) && Number.isFinite(Number(stateObj.state))) {
      const n = Number(stateObj.state);
      const unit = stateObj.attributes?.unit_of_measurement || "°F";
      c = unit.includes("C") ? n : ((n - 32) * 5) / 9;
      f = unit.includes("C") ? (n * 9) / 5 + 32 : n;
    } else if (fallbackC !== null && Number.isFinite(fallbackC)) {
      c = fallbackC;
      f = (c * 9) / 5 + 32;
    } else {
      return { text: fmt === "F" ? "--°F" : fmt === "C" ? "--°C" : "--°F / --°C", celsius: null };
    }

    if (fmt === "F") return { text: `${Math.round(f)}°F`, celsius: c };
    if (fmt === "C") return { text: `${Math.round(c)}°C`, celsius: c };
    return { text: `${Math.round(f)}°F / ${Math.round(c)}°C`, celsius: c };
  }

  _getAltimeterInfo(parsed) {
    const obj = this._getStateObj(this._config.pressure_entity);
    const p = this._numVal(this._config.pressure_entity);
    const sys = this._config.unit_system;
    let inHg = null;
    let hPa = null;
    let isHpa = false;

    if (p !== null) {
      const unit = String(obj?.attributes?.unit_of_measurement || "inHg");
      isHpa = unit.toLowerCase().includes("hpa") || unit.toLowerCase().includes("mb");
      inHg = isHpa ? p * 0.02952998 : p;
      hPa = isHpa ? p : p * 33.86389;
    } else if (parsed?.altInHg !== null && parsed?.altInHg !== undefined) {
      inHg = parsed.altInHg;
      hPa = parsed.altHpa;
      isHpa = parsed.altUnit === "hPa";
    } else {
      return { inHg: null, text: sys === "metric" || sys === "icao" ? "-- hPa" : "-- inHg" };
    }

    if (sys === "metric" || sys === "icao" || (sys === "sensor" && isHpa)) {
      return { inHg, text: `${hPa.toFixed(1)} hPa` };
    }
    return { inHg, text: `${inHg.toFixed(2)} inHg` };
  }

  _getDensityAltitudeText(altInHg, tempC) {
    const metric = this._config.unit_system === "metric";
    if (altInHg === null || tempC === null) return metric ? "-- m" : "-- ft";
    const elev = this._config.elevation_ft ?? 0;
    const pa = elev + (29.92 - altInHg) * 1000;
    const isaC = 15 - 1.98 * (pa / 1000);
    const daFt = Math.round(pa + 118.8 * (tempC - isaC));
    if (metric) return `${Math.round(daFt * 0.3048).toLocaleString()} m`;
    return `${daFt.toLocaleString()} ft`;
  }

  _decodeRemarks(rmkStr) {
    const out = [];
    const tokens = rmkStr.trim().split(/\s+/);
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t === "AO1") out.push("Automated (no precip sensor)");
      else if (t === "AO2") out.push("Automated (precip sensor)");
      else if (t === "$") out.push("Maintenance needed");
      else if (t === "SLPNO") out.push("Sea-level pressure unavailable");
      else if (t === "PRESRR") out.push("Pressure rising rapidly");
      else if (t === "PRESFR") out.push("Pressure falling rapidly");
      else if (t === "FROPA") out.push("Frontal passage");
      else if (t === "PK" && tokens[i + 1] === "WND" && tokens[i + 2]) {
        const m = tokens[i + 2].match(/^(\d{3})(\d{2,3})\/(\d{2,4})$/);
        if (m) {
          out.push(`Peak wind ${m[1]}° ${parseInt(m[2], 10)} kt`);
          i += 2;
        } else {
          out.push(t);
        }
      } else if (/^SLP(\d{3})$/.test(t)) {
        const v = parseInt(t.slice(3), 10);
        const hpa = (v >= 500 ? 900 + v / 10 : 1000 + v / 10).toFixed(1);
        out.push(`Sea-level pressure ${hpa} hPa`);
      } else if (/^T([01])(\d{3})([01])(\d{3})$/.test(t)) {
        const m = t.match(/^T([01])(\d{3})([01])(\d{3})$/);
        const tc = (m[1] === "1" ? -1 : 1) * (parseInt(m[2], 10) / 10);
        const dc = (m[3] === "1" ? -1 : 1) * (parseInt(m[4], 10) / 10);
        out.push(`Exact ${tc.toFixed(1)}°C / ${dc.toFixed(1)}°C`);
      } else if (/^5([0-8])(\d{3})$/.test(t)) {
        const code = parseInt(t[1], 10);
        const hpa = (parseInt(t.slice(2), 10) / 10).toFixed(1);
        const trend =
          code === 0 ? "rising then falling"
          : code <= 3 ? "rising"
          : code === 4 ? "steady"
          : code === 5 ? "falling then rising"
          : "falling";
        out.push(code === 4 ? "Pressure steady (3h)" : `Pressure ${trend} ${hpa} hPa (3h)`);
      } else if (/^P(\d{4})$/.test(t)) {
        out.push(`Hourly precip ${(parseInt(t.slice(1), 10) / 100).toFixed(2)} in`);
      } else if (/^1([01])(\d{3})$/.test(t)) {
        const c = (t[1] === "1" ? -1 : 1) * (parseInt(t.slice(2), 10) / 10);
        out.push(`6h max ${c.toFixed(1)}°C`);
      } else if (/^2([01])(\d{3})$/.test(t)) {
        const c = (t[1] === "1" ? -1 : 1) * (parseInt(t.slice(2), 10) / 10);
        out.push(`6h min ${c.toFixed(1)}°C`);
      } else {
        out.push(t);
      }
    }
    return out.join(" · ");
  }

  _getRemarksText() {
    const rawObj = this._getStateObj(this._config.raw_metar_entity);
    if (!this._isValid(rawObj)) return "None";
    const match = String(rawObj.state || "").match(/\bRMK\s+(.+)$/);
    if (!match || !match[1].trim()) return "None";
    return this._config.remarks_format === "raw" ? match[1].trim() : this._decodeRemarks(match[1]);
  }

  _getObsInfo() {
    const parsed = this._parseRawMetar();
    const iso = parsed?.obsIso;
    if (!iso) return { text: "--", stale: false };
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { text: "--", stale: false };
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mm = String(d.getUTCMinutes()).padStart(2, "0");
    const minsAgo = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
    const age = minsAgo < 60 ? `${minsAgo}m ago` : `${Math.floor(minsAgo / 60)}h ${minsAgo % 60}m ago`;
    return { text: `${hh}:${mm}Z (${age})`, stale: minsAgo > this._config.stale_minutes };
  }

  _getStation(parsed) {
    const rawObj = this._getStateObj(this._config.raw_metar_entity);
    return (rawObj?.attributes?.station || parsed?.station || this._config.station || "KSFO").toUpperCase();
  }

  _formatSimple(entityId, fallback = "--", titleCase = false) {
    const obj = this._getStateObj(entityId);
    if (!this._isValid(obj)) return fallback;
    const raw = String(obj.state).replace(/_/g, " ");
    return titleCase ? raw.replace(/\b\w/g, (c) => c.toUpperCase()) : raw;
  }

  _renderShell() {
    if (!this.shadowRoot || !this._config) return;
    const cfg = this._config;
    const showHeader = cfg.show_clock || cfg.show_station || cfg.show_flight_category;
    const activeRows = FIELD_ROWS.filter((r) => cfg[r.key]);

    const rowsHtml = activeRows
      .map((r) => {
        const classes = ["val", r.id];
        if (r.wrap) classes.push("wrap");
        if (r.muted) classes.push("muted");
        if (r.mono) classes.push("mono");
        const hiddenStyle = r.obs && cfg.obs_time_only_when_stale ? ' style="display: none;"' : "";
        return `<span class="lbl ${r.id}-lbl"${hiddenStyle}>${r.label}</span><span class="${classes.join(" ")}"${hiddenStyle}>--</span>`;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
        }
        ha-card {
          padding: 16px;
          cursor: pointer;
          box-sizing: border-box;
        }
        .header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-bottom: 12px;
          margin-bottom: 12px;
          border-bottom: 1px solid var(--divider-color, rgba(127, 127, 127, 0.2));
        }
        .header-left {
          display: flex;
          align-items: baseline;
          gap: 14px;
        }
        .clock {
          font-size: 1.85rem;
          font-weight: 700;
          line-height: 1.1;
          font-variant-numeric: tabular-nums;
          color: var(--primary-text-color);
        }
        .station {
          font-size: 1.25rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          color: var(--secondary-text-color);
        }
        .cat-wrap {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 4px 10px;
          border-radius: 999px;
          background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
          font-size: 0.9rem;
          font-weight: 700;
          letter-spacing: 0.05em;
        }
        .cat-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          display: inline-block;
        }
        .rows {
          display: grid;
          grid-template-columns: auto 1fr;
          column-gap: 16px;
          row-gap: 8px;
          font-size: 1.05rem;
          font-variant-numeric: tabular-nums;
        }
        .lbl {
          color: var(--secondary-text-color);
          font-weight: 500;
          min-width: 4.5ch;
        }
        .val {
          color: var(--primary-text-color);
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .val.wrap {
          white-space: normal;
          overflow-wrap: anywhere;
        }
        .val.muted {
          color: var(--secondary-text-color);
          font-weight: 500;
          font-size: 0.95rem;
        }
        .val.mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 0.85rem;
          font-weight: 500;
          color: var(--secondary-text-color);
        }
        .val.obs {
          color: var(--secondary-text-color);
          font-weight: 500;
        }
        .val.obs.stale {
          color: #f59e0b;
          font-weight: 600;
        }
        .missing-hint {
          margin-top: 10px;
          font-size: 0.82rem;
          color: #f59e0b;
          display: none;
        }
      </style>
      <ha-card>
        ${
          showHeader
            ? `<div class="header-row">
                <div class="header-left">
                  ${cfg.show_clock ? `<span class="clock">--:--:--</span>` : ""}
                  ${cfg.show_station ? `<span class="station">${cfg.station}</span>` : ""}
                </div>
                ${
                  cfg.show_flight_category
                    ? `<span class="cat-wrap">
                        <span class="cat-dot"></span>
                        <span class="cat-label">---</span>
                      </span>`
                    : ""
                }
              </div>`
            : ""
        }
        ${activeRows.length > 0 ? `<div class="rows">${rowsHtml}</div>` : ""}
        <div class="missing-hint"></div>
      </ha-card>
    `;

    this._els = {
      card: this.shadowRoot.querySelector("ha-card"),
      clock: this.shadowRoot.querySelector(".clock"),
      station: this.shadowRoot.querySelector(".station"),
      catDot: this.shadowRoot.querySelector(".cat-dot"),
      catLabel: this.shadowRoot.querySelector(".cat-label"),
      obsLbl: this.shadowRoot.querySelector(".obs-lbl"),
      missingHint: this.shadowRoot.querySelector(".missing-hint"),
    };
    for (const r of activeRows) {
      this._els[r.id] = this.shadowRoot.querySelector(`.val.${r.id}`);
    }

    const openMoreInfo = () => {
      const entityId = this._config?.raw_metar_entity;
      if (!entityId) return;
      this.dispatchEvent(
        new CustomEvent("hass-more-info", {
          bubbles: true,
          composed: true,
          detail: { entityId },
        })
      );
    };
    this._els.card.setAttribute("tabindex", "0");
    this._els.card.setAttribute("role", "button");
    this._els.card.addEventListener("click", openMoreInfo);
    this._els.card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMoreInfo();
      }
    });

    this._rendered = true;
  }

  _updateClock() {
    if (!this._config) return;
    const now = new Date();
    if (this._els?.clock) {
      const hour12 = this._config.time_format === "12";
      const opts = {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12,
      };
      if (this._config.time_zone) opts.timeZone = this._config.time_zone;
      if (!hour12) opts.hourCycle = "h23";
      this._els.clock.textContent = new Intl.DateTimeFormat(undefined, opts).format(now);
    }

    const curMin = now.getMinutes();
    if (curMin !== this._lastObsMinute && this._hass) {
      this._lastObsMinute = curMin;
      this._updateObs();
    }
  }

  _updateObs() {
    if (!this._els?.obs || !this._config || !this._hass) return;
    const obs = this._getObsInfo();
    const show = this._config.obs_time_only_when_stale ? obs.stale : true;
    if (this._els.obsLbl) this._els.obsLbl.style.display = show ? "" : "none";
    this._els.obs.style.display = show ? "" : "none";
    this._els.obs.textContent = obs.text;
    this._els.obs.classList.toggle("stale", obs.stale);
  }

  _updateData() {
    if (!this._els || !this._config || !this._hass) return;
    const parsed = this._parseRawMetar();
    const ceil = this._getCeilingInfo(parsed);
    const vis = this._getVisibilityInfo(parsed);
    const cat = this._getFlightCategory(ceil.feet, vis.miles);
    const temp = this._formatTemp(this._getStateObj(this._config.temperature_entity), parsed?.tempC ?? null);
    const dew = this._formatTemp(this._getStateObj(this._config.dew_point_entity), parsed?.dewC ?? null);
    const alt = this._getAltimeterInfo(parsed);

    if (this._els.station) this._els.station.textContent = this._getStation(parsed);
    if (this._els.catLabel && this._els.catDot) {
      this._els.catLabel.textContent = cat.label;
      this._els.catLabel.style.color = cat.color;
      this._els.catDot.style.backgroundColor = cat.color;
    }

    if (this._els.wind) this._els.wind.textContent = this._getWindText(parsed);
    if (this._els.vis) this._els.vis.textContent = vis.text;
    if (this._els.ceil) this._els.ceil.textContent = ceil.text;
    if (this._els.clouds) {
      const cloudText = this._formatSimple(this._config.cloud_layers_entity, "");
      if (cloudText) {
        this._els.clouds.textContent = cloudText;
      } else if (parsed?.clouds?.length) {
        this._els.clouds.textContent = parsed.clouds.map((c) => `${c.code} ${c.feet} ft`).join(", ");
      } else {
        this._els.clouds.textContent = parsed?.cavok ? "CAVOK" : "Clear";
      }
    }
    if (this._els.cond) this._els.cond.textContent = this._formatSimple(this._config.weather_condition_entity, "--", true);
    if (this._els.temp) this._els.temp.textContent = temp.text;
    if (this._els.dew) this._els.dew.textContent = dew.text;
    if (this._els.hum) {
      let h = this._numVal(this._config.humidity_entity);
      if (h === null && temp.celsius !== null && dew.celsius !== null) {
        h = 100 * Math.exp((17.625 * dew.celsius) / (243.04 + dew.celsius) - (17.625 * temp.celsius) / (243.04 + temp.celsius));
      }
      this._els.hum.textContent = h !== null ? `${Math.round(Math.min(100, Math.max(0, h)))}%` : "--%";
    }
    if (this._els.alt) this._els.alt.textContent = alt.text;
    if (this._els.da) this._els.da.textContent = this._getDensityAltitudeText(alt.inHg, temp.celsius);
    if (this._els.cavok) {
      const cavokSensor = this._formatSimple(this._config.cavok_entity, "", true);
      this._els.cavok.textContent = cavokSensor || (parsed ? (parsed.cavok ? "Yes" : "No") : "--");
    }
    if (this._els.runways) this._els.runways.textContent = this._formatSimple(this._config.runways_entity);
    if (this._els.trend) this._els.trend.textContent = this._formatSimple(this._config.trend_entity, "None", true);
    if (this._els.taf) {
      const tafObj = this._getStateObj(this._config.taf_entity);
      if (this._isValid(tafObj)) {
        const d = new Date(tafObj.state);
        this._els.taf.textContent = Number.isNaN(d.getTime())
          ? tafObj.state
          : `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}Z`;
      } else {
        this._els.taf.textContent = "--";
      }
    }
    if (this._els.auto) this._els.auto.textContent = this._formatSimple(this._config.auto_indicator_entity, "--", true);
    if (this._els.rmk) this._els.rmk.textContent = this._getRemarksText();
    if (this._els.raw) this._els.raw.textContent = this._formatSimple(this._config.raw_metar_entity);

    this._updateObs();
    if (this._els.missingHint) {
      const hasAny = Boolean(this._getStateObj(this._config.raw_metar_entity) || this._getStateObj(this._config.temperature_entity));
      this._els.missingHint.style.display = hasAny ? "none" : "block";
      if (!hasAny) {
        this._els.missingHint.textContent = `METAR sensors not found for ${this._config.station} (${this._config.raw_metar_entity})`;
      }
    }
    this._els.card.setAttribute("aria-label", `${this._getStation()} ${cat.label} weather`);
  }

  _updateAll() {
    this._updateClock();
    this._updateData();
  }

  getCardSize() {
    const activeCount = this._config ? FIELD_ROWS.filter((r) => this._config[r.key]).length : 7;
    return Math.max(2, Math.ceil((activeCount + 2) / 2));
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6, min_rows: 2 };
  }
}

class HaMetarCard extends MetarMatrixCard {}

class HaMetarCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._rendered = false;
  }

  setConfig(config) {
    this._config = { ...config };
    if (!this._rendered) {
      this._render();
    }
    this._syncValues();
  }

  set hass(hass) {
    this._hass = hass;
  }

  _val(key) {
    return this._config[key] === undefined ? DEFAULT_CONFIG[key] : this._config[key];
  }

  _emit(key, value) {
    const next = { ...this._config };
    if (value === "" || value === undefined) {
      delete next[key];
    } else {
      next[key] = value;
    }
    this._config = next;
    this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: next },
        bubbles: true,
        composed: true,
      })
    );
  }

  _toggleRow(key, label) {
    return `
      <label class="toggle-row">
        <span>${label}</span>
        <input type="checkbox" data-key="${key}" />
      </label>
    `;
  }

  _render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          color: var(--primary-text-color);
          font-family: var(--paper-font-body1_-_font-family, inherit);
        }
        .form {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 4px 0;
        }
        .grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .field {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .field label {
          font-size: 0.8rem;
          color: var(--secondary-text-color);
          font-weight: 500;
        }
        input[type="text"],
        input[type="number"],
        select {
          width: 100%;
          box-sizing: border-box;
          padding: 8px 10px;
          border-radius: 8px;
          border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.35));
          background: var(--card-background-color, #1c1c1c);
          color: var(--primary-text-color);
          font-size: 0.92rem;
          font-family: inherit;
        }
        select option {
          background: var(--card-background-color, #1c1c1c);
          color: var(--primary-text-color);
        }
        details {
          border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.25));
          border-radius: 10px;
          padding: 8px 12px;
        }
        summary {
          cursor: pointer;
          font-weight: 600;
          font-size: 0.92rem;
          user-select: none;
          padding: 2px 0;
        }
        .section-body {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-top: 10px;
          padding-top: 10px;
          border-top: 1px solid var(--divider-color, rgba(127, 127, 127, 0.18));
        }
        .toggle-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          font-size: 0.92rem;
          cursor: pointer;
        }
        input[type="checkbox"] {
          appearance: none;
          -webkit-appearance: none;
          position: relative;
          width: 38px;
          height: 22px;
          border-radius: 999px;
          background: var(--disabled-color, rgba(127, 127, 127, 0.4));
          cursor: pointer;
          flex-shrink: 0;
          transition: background 0.16s ease;
        }
        input[type="checkbox"]::after {
          content: "";
          position: absolute;
          top: 2px;
          left: 2px;
          width: 18px;
          height: 18px;
          border-radius: 50%;
          background: #ffffff;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
          transition: transform 0.16s ease;
        }
        input[type="checkbox"]:checked {
          background: var(--primary-color, #03a9f4);
        }
        input[type="checkbox"]:checked::after {
          transform: translateX(16px);
        }
        .hidden {
          display: none !important;
        }
      </style>
      <div class="form">
        <div class="grid-2">
          <div class="field">
            <label>Station ICAO</label>
            <input type="text" data-key="station" placeholder="KSFO" />
          </div>
          <div class="field">
            <label>Field Elevation (ft)</label>
            <input type="number" data-key="elevation_ft" placeholder="13" />
          </div>
        </div>
        <div class="field">
          <label>Raw METAR Entity (optional override)</label>
          <input type="text" data-key="raw_metar_entity" placeholder="sensor.metar_ksfo_raw_metar" />
        </div>
        <div class="field">
          <label>Unit System</label>
          <select data-key="unit_system">
            <option value="aviation">Aviation — US / FAA (kt, SM, ft, inHg)</option>
            <option value="icao">Aviation — ICAO / Intl (kt, km, ft, hPa)</option>
            <option value="us">US Customary (mph, mi, ft, inHg)</option>
            <option value="metric">Metric (km/h, km, m, hPa)</option>
            <option value="sensor">Use Sensor Units</option>
          </select>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>Clock Format</label>
            <select data-key="time_format">
              <option value="24">24-hour</option>
              <option value="12">12-hour</option>
            </select>
          </div>
          <div class="field">
            <label>Temperature Units</label>
            <select data-key="temp_format">
              <option value="both">°F / °C</option>
              <option value="F">°F only</option>
              <option value="C">°C only</option>
            </select>
          </div>
        </div>
        <details open>
          <summary>Header Options</summary>
          <div class="section-body">
            ${this._toggleRow("show_clock", "Show Clock")}
            ${this._toggleRow("show_station", "Show Station Code")}
            ${this._toggleRow("show_flight_category", "Show Flight Category Pill")}
            <div class="field" data-depends="show_clock">
              <label>Clock Timezone (optional IANA)</label>
              <input type="text" data-key="time_zone" placeholder="America/Los_Angeles" />
            </div>
          </div>
        </details>
        <details open>
          <summary>Core Data Fields</summary>
          <div class="section-body">
            ${this._toggleRow("show_wind", "Wind")}
            ${this._toggleRow("show_visibility", "Visibility")}
            ${this._toggleRow("show_ceiling", "Ceiling")}
            ${this._toggleRow("show_temperature", "Temperature")}
            ${this._toggleRow("show_dew_point", "Dew Point")}
            ${this._toggleRow("show_altimeter", "Altimeter")}
            ${this._toggleRow("show_density_altitude", "Density Altitude")}
          </div>
        </details>
        <details>
          <summary>Additional METAR Fields</summary>
          <div class="section-body">
            ${this._toggleRow("show_humidity", "Relative Humidity (RH)")}
            ${this._toggleRow("show_weather_condition", "Weather Condition")}
            ${this._toggleRow("show_cloud_layers", "Cloud Layers Summary")}
            ${this._toggleRow("show_cavok", "CAVOK")}
            ${this._toggleRow("show_runways", "Runway State")}
            ${this._toggleRow("show_trend", "Trend")}
            ${this._toggleRow("show_taf", "TAF Timestamp")}
            ${this._toggleRow("show_auto_indicator", "Auto / Manual Indicator")}
            ${this._toggleRow("show_remarks", "Remarks (RMK)")}
            <div class="field" data-depends="show_remarks">
              <label>Remarks Format</label>
              <select data-key="remarks_format">
                <option value="decoded">Plain English</option>
                <option value="raw">Raw RMK</option>
              </select>
            </div>
            ${this._toggleRow("show_raw_metar", "Raw METAR Inline")}
          </div>
        </details>
        <details>
          <summary>Observation Freshness</summary>
          <div class="section-body">
            ${this._toggleRow("show_obs_time", "Show Observation Time")}
            <div data-depends="show_obs_time">
              ${this._toggleRow("obs_time_only_when_stale", "Only Show When Stale")}
            </div>
            <div class="field" data-depends="show_obs_time">
              <label>Stale Threshold (minutes)</label>
              <input type="number" data-key="stale_minutes" min="15" max="360" />
            </div>
          </div>
        </details>
      </div>
    `;

    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => {
      const key = el.dataset.key;
      const handle = () => {
        if (el.type === "checkbox") {
          this._emit(key, el.checked);
          this._syncVisibility();
        } else if (el.type === "number") {
          const n = el.value === "" ? undefined : Number(el.value);
          this._emit(key, Number.isFinite(n) ? n : undefined);
        } else {
          const v = key === "station" ? el.value.trim().toUpperCase() : el.value.trim();
          this._emit(key, v);
        }
      };
      el.addEventListener("change", handle);
      if (el.type === "text" || el.type === "number") {
        el.addEventListener("blur", handle);
      }
    });

    this._rendered = true;
  }

  _syncVisibility() {
    if (!this._rendered) return;
    this.shadowRoot.querySelectorAll("[data-depends]").forEach((el) => {
      const dep = el.dataset.depends;
      el.classList.toggle("hidden", !Boolean(this._val(dep)));
    });
  }

  _syncValues() {
    if (!this._rendered) return;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => {
      const key = el.dataset.key;
      const val = this._val(key);
      if (el.type === "checkbox") {
        el.checked = Boolean(val);
      } else if (this.shadowRoot.activeElement !== el) {
        el.value = val === undefined || val === null ? "" : String(val);
      }
    });
    this._syncVisibility();
  }
}

if (!customElements.get("ha-metar-card-editor")) {
  customElements.define("ha-metar-card-editor", HaMetarCardEditor);
}
if (!customElements.get("metar-matrix-card")) {
  customElements.define("metar-matrix-card", MetarMatrixCard);
}
if (!customElements.get("ha-metar-card")) {
  customElements.define("ha-metar-card", HaMetarCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "ha-metar-card")) {
  window.customCards.push({
    type: "ha-metar-card",
    name: "HA METAR Card",
    description: "Clean aviation METAR card with FAA flight rules, Density Altitude, and toggleable fields.",
    preview: true,
    documentationURL: "https://github.com/NetworkInterface/HA-METAR-Card",
  });
}

console.info(
  `%c HA-METAR-CARD %c v${CARD_VERSION} `,
  "color: white; background: #22c55e; font-weight: 700; padding: 2px 4px; border-radius: 3px 0 0 3px;",
  "color: #22c55e; background: #111827; font-weight: 700; padding: 2px 4px; border-radius: 0 3px 3px 0;"
);
