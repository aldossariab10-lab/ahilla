// Shared shell: language, appearance, the chosen place, formatting, Hijri dates, header / dock / footer.
import { T } from "./i18n.js";
import { MARK } from "./brand.js";
import { prayerTimes, FARD, PRAYERS, distanceKm } from "./prayer.js";

export const APP_STORE = "https://apps.apple.com/app/id6836674835";

// ---------- settings (this browser only) ----------
const KEY = "ahillh.v1";
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
const state = load();
export function setting(k, fallback) { return state[k] ?? fallback; }
export function save(k, v) { state[k] = v; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } }

// ---------- language ----------
const urlLang = new URLSearchParams(location.search).get("lang");
export let lang = urlLang === "en" || urlLang === "ar" ? urlLang : setting("lang", "ar");
export const isAr = () => lang === "ar";
export function t(key) { const v = T[key]; return v ? v[isAr() ? 0 : 1] : key; }
const nf = () => new Intl.NumberFormat(isAr() ? "ar-u-nu-arab" : "en-US", { useGrouping: false });
export function num(n, digits = 0) {
  return new Intl.NumberFormat(isAr() ? "ar-u-nu-arab" : "en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits, useGrouping: false }).format(n);
}
export const int = (n) => nf().format(n);
function applyLang() {
  const html = document.documentElement;
  html.lang = lang; html.dir = isAr() ? "rtl" : "ltr"; html.classList.toggle("en", !isAr());
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-t-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.tPlaceholder); });
  document.querySelectorAll("[data-t-label]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.tLabel)); });
}

// ---------- appearance ----------
function applyTheme() {
  const th = setting("theme", "auto");
  if (th === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.dataset.theme = th;
}
applyTheme();
export const isDark = () => {
  const th = setting("theme", "auto");
  return th === "dark" || (th === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
};

// ---------- formatting ----------
export function fmtTime(ms, tz) {
  return new Intl.DateTimeFormat(isAr() ? "ar-u-nu-arab-ca-gregory" : "en-US-u-ca-gregory", { hour: "numeric", minute: "2-digit", timeZone: tz }).format(ms);
}
export function fmtDate(ms, tz, opts = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat(isAr() ? "ar-u-nu-arab-ca-gregory" : "en-GB-u-ca-gregory", { ...opts, timeZone: tz }).format(ms);
}
export function weekdayName(y, m, d, style = "long") {
  return new Intl.DateTimeFormat(isAr() ? "ar-u-ca-gregory" : "en-US", { weekday: style, timeZone: "UTC" }).format(Date.UTC(y, m - 1, d, 12));
}
export function countdown(ms) {
  const mins = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(mins / 60), m = mins % 60;
  const pad = (v) => new Intl.NumberFormat(isAr() ? "ar-u-nu-arab" : "en-US", { minimumIntegerDigits: 2, useGrouping: false }).format(v);
  return `${int(h)}:${pad(m)}`;
}

// ---------- Hijri (Umm al-Qura, like the app's HijriCalendar) ----------
export const HIJRI_MONTHS = {
  ar: ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
  en: ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"],
};
export const hijriMonthName = (m) => HIJRI_MONTHS[lang][m - 1];
const hf = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC" });
/** The Hijri date of a Gregorian day. A +1 adjustment means the Hijri day is one day ahead of Umm al-Qura. */
export function hijriOf(y, m, d, adj = setting("hijriAdj", 0)) {
  const parts = hf.formatToParts(Date.UTC(y, m - 1, d + adj, 12));
  const g = (type) => +parts.find((p) => p.type === type).value;
  return { year: g("year"), month: g("month"), day: g("day") };
}
const ord = (h) => h.year * 354.367 + (h.month - 1) * 29.5306 + h.day;
/** The Gregorian day {y, m, d} of a Hijri date (inverse of hijriOf). */
export function gregorianOf(hy, hm, hd, adj = setting("hijriAdj", 0)) {
  const target = { year: hy, month: hm, day: hd };
  let ms = Date.UTC(622, 6, 16) + (ord(target) - ord({ year: 1, month: 1, day: 1 })) * 86400000;
  for (let i = 0; i < 8; i++) {
    const g = new Date(ms), h = hijriOf(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate(), adj);
    const diff = Math.round(ord(target) - ord(h));
    if (diff === 0 && h.day === hd) break;
    ms += (diff || 1) * 86400000;
  }
  for (let k = -3; k <= 3; k++) {
    const g = new Date(ms + k * 86400000), h = hijriOf(g.getUTCFullYear(), g.getUTCMonth() + 1, g.getUTCDate(), adj);
    if (h.year === hy && h.month === hm && h.day === hd) return { y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate() };
  }
  return null;
}
export function hijriMonthLength(hy, hm) {
  const a = gregorianOf(hy, hm, 1, 0), nm = hm === 12 ? [hy + 1, 1] : [hy, hm + 1], b = gregorianOf(nm[0], nm[1], 1, 0);
  if (!a || !b) return 30;
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);
}
export function formatHijri(h, withYear = true) {
  return withYear ? `${int(h.day)} ${hijriMonthName(h.month)} ${int(h.year)}\u00a0${t("ah")}` : `${int(h.day)} ${hijriMonthName(h.month)}`;
}
/** Today's y/m/d in a time zone. */
export function dayIn(tz, ms = Date.now()) {
  const p = new Intl.DateTimeFormat("en-US-u-ca-gregory", { year: "numeric", month: "numeric", day: "numeric", timeZone: tz }).formatToParts(ms);
  const g = (type) => +p.find((x) => x.type === type).value;
  return { y: g("year"), m: g("month"), d: g("day") };
}
export function addDays({ y, m, d }, n) { const g = new Date(Date.UTC(y, m - 1, d + n)); return { y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate() }; }

// ---------- cities and the chosen place ----------
let citiesPromise;
export function cities() {
  citiesPromise ??= fetch(new URL("../data/cities.json", import.meta.url)).then((r) => r.json()).then((j) =>
    j.rows.map(([name, ar, cc, lat, lon, tz, pop]) => ({ name, ar, cc, lat, lon, tz: j.tz[tz], pop })));
  return citiesPromise;
}
const regionNames = {};
export function countryName(cc) {
  try { return (regionNames[lang] ??= new Intl.DisplayNames([isAr() ? "ar" : "en"], { type: "region" })).of(cc); } catch { return cc; }
}
export const placeName = (p) => (isAr() ? p.ar || p.name : p.name) || t("myLocation");
const fold = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[ً-ٰٟ̀-ͯ]/g, "")
  .replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ـ/g, "").trim();
export async function searchCities(q, limit = 40) {
  const all = await cities(), f = fold(q);
  if (!f) return all.slice(0, limit);
  const pre = [], mid = [];
  for (const c of all) {
    const names = [fold(c.name), fold(c.ar), fold(countryName(c.cc))];
    if (names.some((n) => n.startsWith(f))) pre.push(c); else if (names.some((n) => n.includes(f))) mid.push(c);
    if (pre.length >= limit) break;
  }
  return pre.concat(mid).slice(0, limit);
}
export async function nearestCity(lat, lon) {
  const all = await cities(), k = Math.cos(lat * Math.PI / 180);
  let best = null, bd = Infinity;
  for (const c of all) {
    let dl = Math.abs(c.lon - lon); if (dl > 180) dl = 360 - dl;
    const x = dl * k, y = c.lat - lat, d = x * x + y * y;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
/** The chosen place; the first visit takes the largest city in the browser's time zone (Makkah if none). */
export async function currentPlace() {
  const saved = setting("place");
  if (saved && Number.isFinite(saved.lat)) return saved;
  const all = await cities();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return all.find((c) => c.tz === tz) || all.find((c) => c.name === "Makkah") || all[0];
}
export function setPlace(p) { save("place", p); dispatchEvent(new CustomEvent("placechange", { detail: p })); }

// ---------- prayer times for the chosen place (the app's settings) ----------
export function prayerSettings() { return { method: setting("method", "auto"), madhab: setting("madhab", "shafi") }; }
export function timesOn(day, place, s = prayerSettings()) {
  const ramadan = hijriOf(day.y, day.m, day.d).month === 9;
  return prayerTimes(day.y, day.m, day.d, place, { ...s, ramadan });
}
export const isFriday = (day) => new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay() === 5;
export const prayerLabel = (k, day) => t(k === "dhuhr" && day && isFriday(day) ? "jumuah" : k);
/** The next obligatory prayer after now (looks into tomorrow after Isha). */
export function nextPrayer(place, now = Date.now()) {
  const today = dayIn(place.tz, now);
  for (const day of [today, addDays(today, 1)]) {
    const tt = timesOn(day, place);
    if (!tt) continue;
    for (const k of FARD) if (tt[k] > now) return { kind: k, time: tt[k], day };
  }
  return null;
}
export { PRAYERS, FARD, distanceKm };

// ---------- the mark ----------
export function markSVG(cls = "") {
  const g = MARK.paths.map((d, i) => `<path d="${d}" fill="url(#mk${i}${cls})"/>`).join("");
  const stops = [["--m0a", "--m0b", "--m0c"], ["--m1a", "--m1b"], ["--m2a", "--m2b"]];
  const defs = stops.map((s, i) => `<linearGradient id="mk${i}${cls}" x1="0" y1="0" x2="1" y2="1">${s.map((v, j) =>
    `<stop offset="${j / (s.length - 1)}" style="stop-color:var(${v})"/>`).join("")}</linearGradient>`).join("");
  return `<svg viewBox="0 0 ${MARK.w} ${MARK.h}" aria-hidden="true" class="${cls}"><defs>${defs}</defs>${g}</svg>`;
}

// ---------- icons (line glyphs) ----------
export const ICON = {
  home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9h12v-9"/>',
  prayer: '<path d="M3 18h18"/><path d="M6 18a6 6 0 0 1 12 0"/><path d="M12 5v3M5.6 8.6l1.8 1.8M18.4 8.6l-1.8 1.8"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  qibla: '<circle cx="12" cy="12" r="8.5"/><path d="m12 6 2.5 7.5L12 12l-2.5 1.5z"/>',
  mosques: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  moon: '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13A7 7 0 0 1 15.5 3.5z"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moonSm: '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13A7 7 0 0 1 15.5 3.5z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevS: '<path d="m9 6 6 6-6 6"/>', chevE: '<path d="m15 6-6 6 6 6"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  apple: '<path d="M16.4 12.6c0-2.5 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.9-1.7 0-3.2 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.4-.9-2.4-3.7zM14 5.3c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.5 2.8-1.3z" stroke="none"/>',
};
export const icon = (name, cls = "") => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${ICON[name]}</svg>`;

// ---------- shell ----------
const PAGES = [["home", "index.html"], ["prayer", "prayer.html"], ["calendar", "calendar.html"], ["qibla", "qibla.html"], ["mosques", "mosques.html"], ["moon", "moon.html"]];
const themeIcon = () => ({ auto: "auto", light: "sun", dark: "moonSm" })[setting("theme", "auto")];

export const ROOT = new URL("../", import.meta.url).pathname;   // the site root, wherever it is served
export function shell(page) {
  const nav = PAGES.map(([id, href]) => `<a href="${ROOT}${href}"${id === page ? ' aria-current="page"' : ""} data-t="${id}">${t(id)}</a>`).join("");
  const dock = PAGES.map(([id, href]) => `<a href="${ROOT}${href}"${id === page ? ' aria-current="page"' : ""}>${icon(id)}<span data-t="${id}">${t(id)}</span></a>`).join("");
  document.body.insertAdjacentHTML("afterbegin", `
    <header class="top">
      <a class="brand" href="${ROOT}index.html">${markSVG("hdr")}<b data-t="appName">${t("appName")}</b></a>
      <nav aria-label="${t("tools")}">${nav}</nav>
      <div class="tools">
        <button class="icon-btn lang-btn" id="langBtn" data-t="langSwitch">${t("langSwitch")}</button>
        <button class="icon-btn" id="themeBtn" data-t-label="theme">${icon(themeIcon())}</button>
      </div>
    </header>`);
  document.body.insertAdjacentHTML("beforeend", `
    <nav class="dock" aria-label="${t("tools")}">${dock}</nav>
    <footer>
      <div class="row">
        <a class="store" href="${APP_STORE}">${icon("apple")}<span data-t="getApp">${t("getApp")}</span></a>
        <span class="spacer"></span>
        <a href="${ROOT}privacy-policy.html" data-t="privacy">${t("privacy")}</a>
        <a href="${ROOT}support.html" data-t="support">${t("support")}</a>
      </div>
      <p data-t="footerNote">${t("footerNote")}</p>
      <p data-t="credits">${t("credits")}</p>
    </footer>
    <dialog id="placeDlg">
      <div class="dh"><h3 data-t="choosePlace">${t("choosePlace")}</h3>
        <button class="icon-btn" data-close data-t-label="close">${icon("x")}</button></div>
      <div class="db">
        <button class="btn" id="geoBtn">${icon("locate")}<span data-t="useLocation">${t("useLocation")}</span></button>
        <p class="note err" id="geoMsg" hidden></p>
        <input type="search" id="citySearch" autocomplete="off" data-t-placeholder="searchCity" placeholder="${t("searchCity")}">
        <ul class="results" id="cityResults"></ul>
      </div>
    </dialog>`);
  applyLang();
  document.getElementById("langBtn").onclick = () => { save("lang", isAr() ? "en" : "ar"); const u = new URL(location.href); u.searchParams.delete("lang"); location.href = u; };
  document.getElementById("themeBtn").onclick = (e) => {
    const order = ["auto", "light", "dark"], next = order[(order.indexOf(setting("theme", "auto")) + 1) % 3];
    save("theme", next); applyTheme(); e.currentTarget.innerHTML = icon(themeIcon());
    dispatchEvent(new Event("themechange"));
  };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => dispatchEvent(new Event("themechange")));
  wirePlaceDialog();
}

function wirePlaceDialog() {
  const dlg = document.getElementById("placeDlg"), input = document.getElementById("citySearch"), list = document.getElementById("cityResults");
  dlg.querySelector("[data-close]").onclick = () => dlg.close();
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  const render = async () => {
    const rs = await searchCities(input.value);
    list.innerHTML = rs.length ? "" : `<li class="faint" style="padding:10px 4px">${t("noResults")}</li>`;
    for (const c of rs) {
      const li = document.createElement("li"), b = document.createElement("button");
      b.innerHTML = `<span></span><small></small>`;
      b.firstChild.textContent = placeName(c); b.lastChild.textContent = countryName(c.cc);
      b.onclick = () => { setPlace({ name: c.name, ar: c.ar, cc: c.cc, lat: c.lat, lon: c.lon, tz: c.tz }); dlg.close(); };
      li.append(b); list.append(li);
    }
  };
  let timer; input.oninput = () => { clearTimeout(timer); timer = setTimeout(render, 120); };
  document.getElementById("geoBtn").onclick = () => {
    const msg = document.getElementById("geoMsg");
    msg.hidden = false; msg.classList.remove("err"); msg.textContent = t("locating");
    if (!navigator.geolocation) { msg.classList.add("err"); msg.textContent = t("locDenied"); return; }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = +pos.coords.latitude.toFixed(4), lon = +pos.coords.longitude.toFixed(4);
      const c = await nearestCity(lat, lon), km = distanceKm(lat, lon, c.lat, c.lon);
      // Like the app: a listed town names the fix only within 5 km.
      const named = km <= 5;
      setPlace({ name: named ? c.name : "", ar: named ? c.ar : "", cc: c.cc, lat, lon,
        tz: km < 400 ? c.tz : Intl.DateTimeFormat().resolvedOptions().timeZone, gps: true });
      msg.hidden = true; dlg.close();
    }, () => { msg.classList.add("err"); msg.textContent = t("locDenied"); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  };
  addEventListener("openplace", () => { document.getElementById("geoMsg").hidden = true; dlg.showModal(); input.value = ""; render(); setTimeout(() => input.focus(), 50); });
}

/** A chip showing the place; tapping it opens the city picker. */
export function placeChip(place, cls = "") {
  // A GPS fix far from any listed town is just "my location" (naming it after a town 20 km away misleads, as in the app).
  const label = place.name || place.ar ? placeName(place) : t("myLocation");
  const el = document.createElement("button");
  el.className = "chip " + cls;
  el.innerHTML = `${icon("pin")}<span></span>`;
  el.lastChild.textContent = label;
  el.title = t("changePlace");
  el.onclick = () => dispatchEvent(new Event("openplace"));
  return el;
}
