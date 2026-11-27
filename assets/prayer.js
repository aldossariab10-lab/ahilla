// Prayer times — a line-by-line port of adhan-swift (MIT, Batoul Apps), the library the app uses, so the site and the
// app give the same minutes. Plus the app's own rules from Shared/Prayer/PrayerEngine.swift: the default method by
// country, Umm al-Qura's Isha at 120 min in Ramadan, the high-latitude rule, and the latitude-48.5° polar fallback.

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const norm = (v, max) => v - max * Math.floor(v / max);
const unwind = (deg) => norm(deg, 360);
const quadrantShift = (deg) => (deg >= -180 && deg <= 180) ? deg : deg - 360 * Math.round(deg / 360);

export const METHODS = {
  ummAlQura:             { fajr: 18.5, ishaInterval: 90, ar: "أم القرى (مكة المكرمة)", en: "Umm al-Qura (Makkah)" },
  muslimWorldLeague:     { fajr: 18, isha: 17, adj: { dhuhr: 1 }, ar: "رابطة العالم الإسلامي", en: "Muslim World League" },
  egyptian:              { fajr: 19.5, isha: 17.5, adj: { dhuhr: 1 }, ar: "الهيئة المصرية العامة للمساحة", en: "Egyptian General Authority of Survey" },
  karachi:               { fajr: 18, isha: 18, adj: { dhuhr: 1 }, ar: "جامعة العلوم الإسلامية بكراتشي", en: "University of Islamic Sciences, Karachi" },
  dubai:                 { fajr: 18.2, isha: 18.2, adj: { sunrise: -3, dhuhr: 3, asr: 3, maghrib: 3 }, ar: "دبي", en: "Dubai" },
  kuwait:                { fajr: 18, isha: 17.5, ar: "الكويت", en: "Kuwait" },
  qatar:                 { fajr: 18, ishaInterval: 90, ar: "قطر", en: "Qatar" },
  singapore:             { fajr: 20, isha: 18, adj: { dhuhr: 1 }, rounding: "up", ar: "سنغافورة وماليزيا وإندونيسيا", en: "Singapore, Malaysia & Indonesia" },
  turkey:                { fajr: 18, isha: 17, adj: { sunrise: -7, dhuhr: 5, asr: 4, maghrib: 7 }, ar: "تركيا (ديانت)", en: "Turkey (Diyanet)" },
  tehran:                { fajr: 17.7, isha: 14, maghrib: 4.5, ar: "معهد الجيوفيزياء بطهران", en: "Institute of Geophysics, Tehran" },
  northAmerica:          { fajr: 15, isha: 15, adj: { dhuhr: 1 }, ar: "أمريكا الشمالية (ISNA)", en: "North America (ISNA)" },
  moonsightingCommittee: { fajr: 18, isha: 18, adj: { dhuhr: 5, maghrib: 3 }, ar: "لجنة رؤية الهلال", en: "Moonsighting Committee" },
};

export function defaultMethod(cc) {
  const c = (cc || "").toUpperCase();
  if (["SA", "YE"].includes(c)) return "ummAlQura";
  if (c === "AE") return "dubai";
  if (c === "KW") return "kuwait";
  if (["QA", "BH", "OM"].includes(c)) return "qatar";
  if (["EG", "SD", "LY", "SY", "LB", "JO", "PS", "IQ", "DZ", "TN", "MA", "MR", "SO", "DJ"].includes(c)) return "egyptian";
  if (["PK", "IN", "BD", "AF", "NP", "LK"].includes(c)) return "karachi";
  if (["US", "CA"].includes(c)) return "northAmerica";
  if (["SG", "MY", "ID", "BN"].includes(c)) return "singapore";
  if (c === "TR") return "turkey";
  if (c === "IR") return "tehran";
  if (["GB", "IE"].includes(c)) return "moonsightingCommittee";
  return "muslimWorldLeague";
}

// ---- Astronomical (Meeus) ---------------------------------------------------------------------------------------
function julianDay(y, m, d, hours = 0) {
  const Y = m > 2 ? y : y - 1, M = m > 2 ? m : m + 12, D = d + hours / 24;
  const A = Math.trunc(Y / 100), B = 2 - A + Math.trunc(A / 4);
  return Math.trunc(365.25 * (Y + 4716)) + Math.trunc(30.6001 * (M + 1)) + D + B - 1524.5;
}
const julianCentury = (jd) => (jd - 2451545.0) / 36525;
const meanSolarLongitude = (T) => unwind(280.4664567 + 36000.76983 * T + 0.0003032 * T * T);
const meanLunarLongitude = (T) => unwind(218.3165 + 481267.8813 * T);
const ascendingLunarNode = (T) => unwind(125.04452 - 1934.136261 * T + 0.0020708 * T * T + T ** 3 / 450000);
const meanSolarAnomaly = (T) => unwind(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
function solarEquationOfCenter(T, M) {
  const m = M * D2R;
  return (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(m) + (0.019993 - 0.000101 * T) * Math.sin(2 * m) + 0.000289 * Math.sin(3 * m);
}
function apparentSolarLongitude(T, L0) {
  const lon = L0 + solarEquationOfCenter(T, meanSolarAnomaly(T));
  const O = 125.04 - 1934.136 * T;
  return unwind(lon - 0.00569 - 0.00478 * Math.sin(O * D2R));
}
const meanObliquity = (T) => 23.439291 - 0.013004167 * T - 0.0000001639 * T * T + 0.0000005036 * T ** 3;
const apparentObliquity = (T, e0) => e0 + 0.00256 * Math.cos((125.04 - 1934.136 * T) * D2R);
function meanSiderealTime(T) {
  const JD = T * 36525 + 2451545.0;
  return unwind(280.46061837 + 360.98564736629 * (JD - 2451545) + 0.000387933 * T * T - T ** 3 / 38710000);
}
const nutationLongitude = (L0, Lp, O) => (-17.2 / 3600) * Math.sin(O * D2R) - (1.32 / 3600) * Math.sin(2 * L0 * D2R) - (0.23 / 3600) * Math.sin(2 * Lp * D2R) + (0.21 / 3600) * Math.sin(2 * O * D2R);
const nutationObliquity = (L0, Lp, O) => (9.2 / 3600) * Math.cos(O * D2R) + (0.57 / 3600) * Math.cos(2 * L0 * D2R) + (0.10 / 3600) * Math.cos(2 * Lp * D2R) - (0.09 / 3600) * Math.cos(2 * O * D2R);

function solarCoordinates(jd) {
  const T = julianCentury(jd);
  const L0 = meanSolarLongitude(T), Lp = meanLunarLongitude(T), O = ascendingLunarNode(T);
  const lambda = apparentSolarLongitude(T, L0) * D2R;
  const theta0 = meanSiderealTime(T);
  const dPsi = nutationLongitude(L0, Lp, O), dEps = nutationObliquity(L0, Lp, O);
  const e0 = meanObliquity(T), eApp = apparentObliquity(T, e0) * D2R;
  return {
    declination: Math.asin(Math.sin(eApp) * Math.sin(lambda)) * R2D,
    rightAscension: unwind(Math.atan2(Math.cos(eApp) * Math.sin(lambda), Math.cos(lambda)) * R2D),
    siderealTime: theta0 + ((dPsi * 3600) * Math.cos((e0 + dEps) * D2R)) / 3600,
  };
}
const altitude = (phi, dec, H) => Math.asin(Math.sin(phi * D2R) * Math.sin(dec * D2R) + Math.cos(phi * D2R) * Math.cos(dec * D2R) * Math.cos(H * D2R)) * R2D;
function approximateTransit(L, theta0, a2) {
  const Lw = -L;
  const m0 = norm((a2 + Lw - theta0) / 360, 1);
  const expected = norm((12.0 - L / 15.0) / 24.0, 1);
  if (m0 - expected > 0.5) return m0 - 1.0;
  if (expected - m0 > 0.5) return m0 + 1.0;
  return m0;
}
const interpolate = (y2, y1, y3, n) => { const a = y2 - y1, b = y3 - y2, c = b - a; return y2 + (n / 2) * (a + b + n * c); };
function interpolateAngles(y2, y1, y3, n) { const a = unwind(y2 - y1), b = unwind(y3 - y2), c = b - a; return y2 + (n / 2) * (a + b + n * c); }
function correctedTransit(m0, L, theta0, a2, a1, a3) {
  const Lw = -L;
  const th = unwind(theta0 + 360.985647 * m0);
  const a = unwind(interpolateAngles(a2, a1, a3, m0));
  const H = quadrantShift(th - Lw - a);
  return (m0 + H / -360) * 24;
}
function correctedHourAngle(m0, h0, lat, lon, after, theta0, a2, a1, a3, d2, d1, d3) {
  const Lw = -lon;
  const t1 = Math.sin(h0 * D2R) - Math.sin(lat * D2R) * Math.sin(d2 * D2R);
  const t2 = Math.cos(lat * D2R) * Math.cos(d2 * D2R);
  const H0 = Math.acos(t1 / t2) * R2D;
  const m = after ? m0 + H0 / 360 : m0 - H0 / 360;
  const th = unwind(theta0 + 360.985647 * m);
  const a = unwind(interpolateAngles(a2, a1, a3, m));
  const dec = interpolate(d2, d1, d3, m);
  const H = th - Lw - a;
  const h = altitude(lat, dec, H);
  const dm = (h - h0) / (360 * Math.cos(dec * D2R) * Math.cos(lat * D2R) * Math.sin(H * D2R));
  return (m + dm) * 24;
}

// A UTC instant from a day and fractional hours, like DateComponents.settingHour (floored h/m/s).
function settingHour(y, m, d, value) {
  if (!Number.isFinite(value) || value === 0) return null;
  const h = Math.floor(value), mi = Math.floor((value - h) * 60), s = Math.floor((value - (h + mi / 60)) * 3600);
  return Date.UTC(y, m - 1, d, h, mi, s);
}

class SolarTime {
  constructor(y, m, d, lat, lon) {
    Object.assign(this, { y, m, d, lat, lon });
    const jd = julianDay(y, m, d);
    this.prev = solarCoordinates(jd - 1); this.solar = solarCoordinates(jd); this.next = solarCoordinates(jd + 1);
    const s = this.solar;
    this.m0 = approximateTransit(lon, s.siderealTime, s.rightAscension);
    this.transit = settingHour(y, m, d, correctedTransit(this.m0, lon, s.siderealTime, s.rightAscension, this.prev.rightAscension, this.next.rightAscension));
    this.sunrise = this.angle(-50 / 60, false);
    this.sunset = this.angle(-50 / 60, true);
  }
  angle(a, after) {
    const s = this.solar, p = this.prev, n = this.next;
    const h = correctedHourAngle(this.m0, a, this.lat, this.lon, after, s.siderealTime, s.rightAscension, p.rightAscension, n.rightAscension,
      s.declination, p.declination, n.declination);
    return settingHour(this.y, this.m, this.d, h);
  }
  afternoon(shadow) {
    const tangent = Math.abs(this.lat - this.solar.declination);
    const inverse = shadow + Math.tan(tangent * D2R);
    return this.angle(Math.atan(1.0 / inverse) * R2D, true);
  }
}

const isLeap = (y) => (y % 4 === 0) && !(y % 100 === 0 && y % 400 !== 0);
function daysSinceSolstice(dayOfYear, year, lat) {
  const daysInYear = isLeap(year) ? 366 : 365;
  if (lat >= 0) { let v = dayOfYear + 10; if (v >= daysInYear) v -= daysInYear; return v; }
  let v = dayOfYear - (isLeap(year) ? 173 : 172); if (v < 0) v += daysInYear; return v;
}
function seasonAdjust(a, b, c, d, dyy) {
  if (dyy < 91) return a + (b - a) / 91.0 * dyy;
  if (dyy < 137) return b + (c - b) / 46.0 * (dyy - 91);
  if (dyy < 183) return c + (d - c) / 46.0 * (dyy - 137);
  if (dyy < 229) return d + (c - d) / 46.0 * (dyy - 183);
  if (dyy < 275) return c + (b - c) / 46.0 * (dyy - 229);
  return b + (a - b) / 91.0 * (dyy - 275);
}
function morningTwilight(lat, day, year, sunrise) {
  const L = Math.abs(lat);
  const adj = seasonAdjust(75 + 28.65 / 55 * L, 75 + 19.44 / 55 * L, 75 + 32.74 / 55 * L, 75 + 48.10 / 55 * L, daysSinceSolstice(day, year, lat));
  return sunrise + Math.round(adj * -60.0) * 1000;
}
function eveningTwilight(lat, day, year, sunset) {
  const L = Math.abs(lat);   // shafaq "general", adhan's default (the app does not change it)
  const adj = seasonAdjust(75 + 25.60 / 55 * L, 75 + 2.050 / 55 * L, 75 - 9.210 / 55 * L, 75 + 6.140 / 55 * L, daysSinceSolstice(day, year, lat));
  return sunset + Math.round(adj * 60.0) * 1000;
}

function roundMinute(t, rounding) {
  const d = new Date(t), s = d.getUTCSeconds();
  const base = t - s * 1000 - d.getUTCMilliseconds();
  if (rounding === "up") return base + (s > 0 ? 60000 : 0);
  return base + Math.round(s / 60) * 60000;
}

// adhan's PrayerTimes(coordinates:date:calculationParameters:). Returns UTC milliseconds, or null (polar day/night).
function adhan(y, m, d, lat, lon, p) {
  const st = new SolarTime(y, m, d, lat, lon);
  const tm = new Date(Date.UTC(y, m - 1, d + 1));
  const st2 = new SolarTime(tm.getUTCFullYear(), tm.getUTCMonth() + 1, tm.getUTCDate(), lat, lon);
  if (st.transit == null || st.sunrise == null || st.sunset == null || st2.sunrise == null) return null;
  const dayOfYear = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
  const sunrise = st.sunrise, sunset = st.sunset, dhuhr = st.transit;
  const asr = st.afternoon(p.madhab === "hanafi" ? 2 : 1);
  const night = st2.sunrise - sunset;
  const msc = p.method === "moonsightingCommittee";
  const portions = (p.highLatitude ?? (lat > 48 ? "seventh" : "middle")) === "seventh" ? [1 / 7, 1 / 7] : [1 / 2, 1 / 2];

  let fajr = st.angle(-p.fajr, false);
  if (msc && lat >= 55) fajr = sunrise - night / 7;
  const safeFajr = msc ? morningTwilight(lat, dayOfYear, y, sunrise) : sunrise - portions[0] * night;
  if (fajr == null || fajr < safeFajr) fajr = safeFajr;

  let isha, maghrib = sunset;
  if (p.ishaInterval > 0) {
    isha = sunset + p.ishaInterval * 60000;
  } else {
    isha = st.angle(-p.isha, true);
    if (msc && lat >= 55) isha = sunset + night / 7;
    const safeIsha = msc ? eveningTwilight(lat, dayOfYear, y, sunset) : sunset + portions[1] * night;
    if (isha == null || isha > safeIsha) isha = safeIsha;
  }
  if (p.maghrib) {
    const mt = st.angle(-p.maghrib, true);
    if (mt != null && sunset < mt && (isha > mt || isha == null)) maghrib = mt;
  }
  if (asr == null) return null;
  const out = { fajr, sunrise, dhuhr, asr, maghrib, isha };
  for (const k of Object.keys(out)) {
    const extra = ((p.adjustments?.[k] || 0) + (p.adj?.[k] || 0)) * 60000;
    out[k] = roundMinute(out[k] + extra, p.rounding);
  }
  return out;
}

export const PRAYERS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
export const FARD = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

/**
 * The app's PrayerEngine.times(for:location:settings:).
 * place: {lat, lon, cc}; settings: {method?: key|"auto", madhab: "shafi"|"hanafi", ramadan: bool (Hijri month 9 that day)}.
 */
export function prayerTimes(y, m, d, place, settings = {}) {
  const key = settings.method && settings.method !== "auto" && METHODS[settings.method] ? settings.method : defaultMethod(place.cc);
  const base = METHODS[key];
  const p = { ...base, method: key, madhab: settings.madhab || "shafi", adjustments: settings.adjustments || {} };
  // The app's "automatic": adhan's recommended rule (seventh of the night above 48° N, else middle of the night).
  p.highLatitude = place.lat > 48 ? "seventh" : "middle";
  if (key === "ummAlQura" && settings.ramadan) p.ishaInterval = 120;
  let t = adhan(y, m, d, place.lat, place.lon, p), estimated = false;
  if (!t && Math.abs(place.lat) > 48) {
    t = adhan(y, m, d, place.lat > 0 ? 48.5 : -48.5, place.lon, p);
    estimated = !!t;
  }
  return t ? { ...t, estimated, method: key } : null;
}

// Qibla (adhan's Qibla.swift) and the great-circle distance to the Kaaba.
export const KAABA = { lat: 21.4225241, lon: 39.8261818 };
export function qibla(lat, lon) {
  const t1 = Math.sin(KAABA.lon * D2R - lon * D2R);
  const t2 = Math.cos(lat * D2R) * Math.tan(KAABA.lat * D2R);
  const t3 = Math.sin(lat * D2R) * Math.cos(KAABA.lon * D2R - lon * D2R);
  return unwind(Math.atan2(t1, t2 - t3) * R2D);
}
export function distanceKm(lat1, lon1, lat2, lon2) {
  const dLat = (lat2 - lat1) * D2R, dLon = (lon2 - lon1) * D2R;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
