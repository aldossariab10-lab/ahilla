// The app's sky colours (Shared/Design/SkyTone.swift) and moon (Shared/Astronomy/Astro.swift: Meeus ch. 49 phases,
// Schlyter positions), ported as they are.
const rad = Math.PI / 180;
const norm = (x) => { const r = x % 360; return r < 0 ? r + 360 : r; };
const jdOf = (ms) => ms / 86400000 + 2440587.5;
const msOf = (jd) => (jd - 2440587.5) * 86400000;

// ---------- sky ----------
const tone = (top, mid, bottom, night) => ({ c: [top, mid, bottom].map((h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]), night });
const SKY = {
  night: tone(0x060A1C, 0x0F1838, 0x242B5E, 1), fajr: tone(0x0D1434, 0x3B2F68, 0xC27480, 0.55),
  sunrise: tone(0x24427A, 0x8D7BA8, 0xF3B48C, 0.1), morning: tone(0x1D5C96, 0x4C91C3, 0xB5DBEC, 0),
  noon: tone(0x165590, 0x3D88BF, 0xA3D1E8, 0), asr: tone(0x1D588C, 0x6C9DBD, 0xEED5A2, 0),
  golden: tone(0x29487C, 0xB98469, 0xF6B865, 0.05), maghrib: tone(0x1A1E54, 0x8B4A79, 0xF1885A, 0.35),
  dusk: tone(0x0D1137, 0x3A2A66, 0x7B4B80, 0.75),
};
const mix = (a, b, t) => ({ c: a.c.map((col, i) => col.map((v, j) => Math.round(v + (b.c[i][j] - v) * t))), night: a.night + (b.night - a.night) * t });
export function skyAt(now, d) {
  if (!d) return SKY.night;
  const m = 60000;
  const keys = [[d.fajr - 25 * m, SKY.night], [d.fajr + 5 * m, SKY.fajr], [d.sunrise, SKY.sunrise], [d.sunrise + 55 * m, SKY.morning],
    [d.dhuhr, SKY.noon], [d.asr, SKY.asr], [d.maghrib - 40 * m, SKY.golden], [d.maghrib, SKY.maghrib], [d.maghrib + 30 * m, SKY.dusk],
    [Math.min(d.isha + 20 * m, d.maghrib + 110 * m), SKY.night]].sort((a, b) => a[0] - b[0]);
  if (now <= keys[0][0] || now >= keys[keys.length - 1][0]) return SKY.night;
  for (let i = 0; i < keys.length - 1; i++) {
    if (now >= keys[i][0] && now <= keys[i + 1][0]) {
      const span = keys[i + 1][0] - keys[i][0], t = span > 0 ? (now - keys[i][0]) / span : 0;
      return mix(keys[i][1], keys[i + 1][1], t * t * (3 - 2 * t));
    }
  }
  return SKY.night;
}
export const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
export function bodyAt(now, d) {
  if (!d) return { sun: false, p: 0.5 };
  if (now >= d.sunrise && now <= d.maghrib) return { sun: true, p: (now - d.sunrise) / (d.maghrib - d.sunrise) };
  const after = now > d.maghrib, start = after ? d.maghrib : d.maghrib - 86400000, end = after ? d.sunrise + 86400000 : d.sunrise;
  return { sun: false, p: Math.min(1, Math.max(0, (now - start) / (end - start))) };
}

// ---------- moon ----------
const PHASE = { new: 0, firstQuarter: 0.25, full: 0.5, lastQuarter: 0.75 };
function deltaT(jde) { const y = 2000 + (jde - 2451545.0) / 365.25; if (y >= 2005 && y < 2050) { const t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; } return 69; }
export function moonPhaseDate(k, phase) {
  const kk = Math.floor(k) + PHASE[phase], T = kk / 1236.85;
  let jde = 2451550.09766 + 29.530588861 * kk + 0.00015437 * T * T - 0.000000150 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = (2.5534 + 29.10535670 * kk - 0.0000014 * T * T) * rad;
  const Mp = (201.5643 + 385.81693528 * kk + 0.0107582 * T * T + 0.00001238 * T ** 3) * rad;
  const F = (160.7108 + 390.67050284 * kk - 0.0016118 * T * T - 0.00000227 * T ** 3) * rad;
  const O = (124.7746 - 1.56375588 * kk + 0.0020672 * T * T) * rad;
  const s = Math.sin;
  let c;
  if (phase === "new" || phase === "full") {
    const n = phase === "new";
    c = (n ? -0.40720 : -0.40614) * s(Mp) + (n ? 0.17241 : 0.17302) * E * s(M);
    c += (n ? 0.01608 : 0.01614) * s(2 * Mp) + (n ? 0.01039 : 0.01043) * s(2 * F);
    c += (n ? 0.00739 : 0.00734) * E * s(Mp - M) - (n ? 0.00514 : 0.00515) * E * s(Mp + M);
    c += (n ? 0.00208 : 0.00209) * E * E * s(2 * M) - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F);
    c += 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F);
    c += 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(O);
  } else {
    c = -0.62801 * s(Mp) + 0.17172 * E * s(M) - 0.01183 * E * s(Mp + M) + 0.00862 * s(2 * Mp);
    c += 0.00804 * s(2 * F) + 0.00454 * E * s(Mp - M) + 0.00204 * E * E * s(2 * M) - 0.00180 * s(Mp - 2 * F);
    c += -0.00070 * s(Mp + 2 * F) - 0.00040 * s(3 * Mp) - 0.00034 * E * s(2 * Mp - M) + 0.00032 * E * s(M + 2 * F);
    c += 0.00032 * E * s(M - 2 * F) - 0.00028 * E * E * s(Mp + 2 * M) + 0.00027 * E * s(2 * Mp + M) - 0.00017 * s(O);
    const W = 0.00306 - 0.00038 * E * Math.cos(M) + 0.00026 * Math.cos(Mp) - 0.00002 * Math.cos(Mp - M) + 0.00002 * Math.cos(Mp + M) + 0.00002 * Math.cos(2 * F);
    c += phase === "firstQuarter" ? W : -W;
  }
  const A = [[0.000325, 299.77, 0.107408], [0.000165, 251.88, 0.016321], [0.000164, 251.83, 26.651886], [0.000126, 349.42, 36.412478],
    [0.000110, 84.66, 18.206239], [0.000062, 141.74, 53.303771], [0.000060, 207.14, 2.453732], [0.000056, 154.84, 7.306860],
    [0.000047, 34.52, 27.261239], [0.000042, 207.19, 0.121824], [0.000040, 291.34, 1.844379], [0.000037, 161.72, 24.198154],
    [0.000035, 239.56, 25.513099], [0.000023, 331.55, 3.592518]];
  A.forEach((a, i) => { c += a[0] * Math.sin((a[1] + a[2] * kk - (i === 0 ? 0.009173 * T * T : 0)) * rad); });
  jde += c;
  return msOf(jde - deltaT(jde) / 86400);
}
export function upcomingPhases(after, count = 8) {
  const year = 2000 + (jdOf(after) - 2451545.0) / 365.25, k0 = Math.floor((year - 2000) * 12.3685) - 1, out = [];
  for (let k = k0; k <= k0 + Math.floor(count / 4) + 3; k++) for (const p of Object.keys(PHASE)) { const d = moonPhaseDate(k, p); if (d > after) out.push({ phase: p, date: d }); }
  return out.sort((a, b) => a.date - b.date).slice(0, count);
}
function previousNewMoon(before) {
  const year = 2000 + (jdOf(before) - 2451545.0) / 365.25;
  let k = Math.floor((year - 2000) * 12.3685) + 1, d = moonPhaseDate(k, "new");
  while (d > before) { k -= 1; d = moonPhaseDate(k, "new"); }
  return d;
}
function kepler(M, e) {
  let E = M + e * (180 / Math.PI) * Math.sin(M * rad) * (1 + e * Math.cos(M * rad));
  for (let i = 0; i < 5; i++) E = E - (E - e * (180 / Math.PI) * Math.sin(E * rad) - M) / (1 - e * Math.cos(E * rad));
  return E;
}
function sunLon(d) {
  const w = 282.9404 + 4.70935e-5 * d, e = 0.016709 - 1.151e-9 * d, M = norm(356.0470 + 0.9856002585 * d), E = kepler(M, e);
  const xv = Math.cos(E * rad) - e, yv = Math.sqrt(1 - e * e) * Math.sin(E * rad);
  return norm(Math.atan2(yv, xv) / rad + w);
}
function moonEcliptic(d) {
  const N = norm(125.1228 - 0.0529538083 * d), i = 5.1454, w = norm(318.0634 + 0.1643573223 * d);
  const a = 60.2666, e = 0.054900, M = norm(115.3654 + 13.0649929509 * d), E = kepler(M, e);
  const xv = a * (Math.cos(E * rad) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E * rad);
  const v = Math.atan2(yv, xv) / rad, r = Math.hypot(xv, yv);
  const xh = r * (Math.cos(N * rad) * Math.cos((v + w) * rad) - Math.sin(N * rad) * Math.sin((v + w) * rad) * Math.cos(i * rad));
  const yh = r * (Math.sin(N * rad) * Math.cos((v + w) * rad) + Math.cos(N * rad) * Math.sin((v + w) * rad) * Math.cos(i * rad));
  const zh = r * Math.sin((v + w) * rad) * Math.sin(i * rad);
  let lon = Math.atan2(yh, xh) / rad, lat = Math.atan2(zh, Math.hypot(xh, yh)) / rad;
  const Ms = norm(356.0470 + 0.9856002585 * d), ws = 282.9404 + 4.70935e-5 * d, Ls = Ms + ws, Lm = M + w + N, D = Lm - Ls, F = Lm - N;
  const s = (x) => Math.sin(x * rad);
  lon += -1.274 * s(M - 2 * D) + 0.658 * s(2 * D) - 0.186 * s(Ms) - 0.059 * s(2 * M - 2 * D);
  lon += -0.057 * s(M - 2 * D + Ms) + 0.053 * s(M + 2 * D) + 0.046 * s(2 * D - Ms) + 0.041 * s(M - Ms);
  lon += -0.035 * s(D) - 0.031 * s(M + Ms) - 0.015 * s(2 * F - 2 * D) + 0.011 * s(M - 4 * D);
  lat += -0.173 * s(F - 2 * D) - 0.055 * s(M - F - 2 * D) - 0.046 * s(M + F - 2 * D) + 0.033 * s(F + 2 * D) + 0.017 * s(2 * M + F);
  return { lon: norm(lon), lat };
}
/** Moon age (days), illuminated fraction (0…1), waxing. */
export function moonInfo(now) {
  const d = jdOf(now) - 2451543.5, sl = sunLon(d), m = moonEcliptic(d), dLon = norm(m.lon - sl);
  const illum = (1 - Math.cos(m.lat * rad) * Math.cos(dLon * rad)) / 2;
  return { age: (now - previousNewMoon(now)) / 86400000, illumination: illum, waxing: dLon < 180 };
}
export function phaseKey({ illumination: f, waxing }) {
  if (f < 0.03) return "phNew";
  if (f > 0.97) return "phFull";
  if (Math.abs(f - 0.5) < 0.04) return waxing ? "phFirst" : "phLast";
  if (f < 0.5) return waxing ? "phWaxC" : "phWanC";
  return waxing ? "phWaxG" : "phWanG";
}
/** An SVG of the moon's lit part (the terminator is an ellipse). Waxing is lit on the right, as seen from the north. */
export function moonSVG({ illumination: f, waxing }, size = 200, lit = "#F4EFE6", dark = "rgba(255,255,255,.07)") {
  const r = size / 2 - 2, c = size / 2, k = 1 - 2 * f, rx = Math.abs(k) * r;
  const right = waxing;                       // the lit limb
  const limb = `M ${c} ${c - r} A ${r} ${r} 0 0 ${right ? 1 : 0} ${c} ${c + r}`;
  const term = `A ${rx} ${r} 0 0 ${(k > 0) === right ? 0 : 1} ${c} ${c - r}`;
  return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${c}" cy="${c}" r="${r}" fill="${dark}"/><path d="${limb} ${term} Z" fill="${lit}"/></svg>`;
}
