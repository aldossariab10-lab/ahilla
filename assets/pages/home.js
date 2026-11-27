import { shell, t, isAr, int, currentPlace, placeChip, dayIn, hijriOf, formatHijri, fmtDate, fmtTime, timesOn, nextPrayer,
  prayerLabel, countdown, PRAYERS, APP_STORE, ROOT, icon } from "../app.js";
import { BRAND_AYAH } from "../brand.js";
import { skyAt, bodyAt, rgb, moonInfo } from "../astro.js";

shell("home");
const main = document.getElementById("main");

// Section tiles: the app's tile colours (emerald, turquoise, lapis, maroon, saffron, ivory) with a simple drawn scene.
const TILES = [
  ["prayer", "prayer.html", ["#0E5A47", "#0A3B30"], '<path d="M14 70h72" stroke="#F0DCAE" stroke-width="3" stroke-linecap="round"/><path d="M28 70a22 22 0 0 1 44 0" fill="#F3CB6C"/><g stroke="#F0DCAE" stroke-width="3" stroke-linecap="round"><path d="M50 30v9M27 41l6 6M73 41l-6 6M18 58h7M75 58h7"/></g>'],
  ["calendar", "calendar.html", ["#1F5E73", "#123F4E"], '<rect x="22" y="24" width="56" height="54" rx="10" fill="#F4EFE6"/><rect x="22" y="24" width="56" height="15" rx="7" fill="#C0483C"/><path d="M22 34h56v5H22z" fill="#C0483C"/><text x="50" y="70" text-anchor="middle" font-family="Amiri Quran, serif" font-size="27" fill="#1E180E">DAY</text>'],
  ["qibla", "qibla.html", ["#24356E", "#16224A"], '<circle cx="50" cy="50" r="28" fill="none" stroke="#F0DCAE" stroke-width="3"/><path d="m50 26 8 24-8-5-8 5z" fill="#F3CB6C"/><path d="m50 74-8-24 8 5 8-5z" fill="#F4EFE6" opacity=".5"/><rect x="45" y="12" width="10" height="9" rx="1.5" fill="#1E180E" stroke="#F3CB6C" stroke-width="1.5"/>'],
  ["mosques", "mosques.html", ["#6B2737", "#45161F"], '<circle cx="66" cy="36" r="9" fill="#F3CB6C"/><path d="M28 74V56a14 14 0 0 1 28 0v18z" fill="#F4EFE6"/><path d="M42 36v6" stroke="#F4EFE6" stroke-width="3"/><path d="M64 74V44h7v30z" fill="#F4EFE6"/><path d="M67.5 38v6" stroke="#F4EFE6" stroke-width="2.5"/><path d="M14 74h72" stroke="#F0DCAE" stroke-width="3" stroke-linecap="round"/>'],
  ["moon", "moon.html", ["#7A5A12", "#4E390A"], "MOON"],
  ["getApp", APP_STORE, ["#2A2E3A", "#161A24"], '<g transform="translate(26 22) scale(2)">' + '<path fill="#F4EFE6" d="M16.4 12.6c0-2.5 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.9-1.7 0-3.2 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8-.1 0-2.4-.9-2.4-3.7zM14 5.3c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.1-.5 2.8-1.3z"/></g>'],
];

function skySVG(tone, body, night) {
  const [top, mid, bot] = tone.c.map(rgb);
  // the body rides an arc from the east (start side) to the west
  const x = 50 + body.p * 300, y = 108 - Math.sin(body.p * Math.PI) * 74;   // above the date
  const stars = night > 0.3 ? [[60, 70], [120, 40], [300, 60], [340, 110], [80, 130], [250, 30], [200, 90], [365, 40], [30, 100]]
    .map(([sx, sy], i) => `<circle cx="${sx}" cy="${sy}" r="${i % 3 ? 1 : 1.5}" fill="#fff" opacity="${(night * (0.4 + (i % 4) * 0.15)).toFixed(2)}"/>`).join("") : "";
  const m = moonInfo(Date.now());
  const sun = `<circle cx="${x}" cy="${y}" r="15" fill="#FFE2A0"/><circle cx="${x}" cy="${y}" r="26" fill="#FFE2A0" opacity=".18"/>`;
  const lit = m.illumination, k = 1 - 2 * lit, rx = Math.abs(k) * 13, right = m.waxing;
  const moon = `<circle cx="${x}" cy="${y}" r="13" fill="#fff" opacity=".08"/><path d="M ${x} ${y - 13} A 13 13 0 0 ${right ? 1 : 0} ${x} ${y + 13} A ${rx} 13 0 0 ${(k > 0) === right ? 0 : 1} ${x} ${y - 13} Z" fill="#F4EFE6"/>`;
  return `<svg class="bg" viewBox="0 0 400 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs>
    <rect width="400" height="330" fill="url(#sky)"/>${stars}${body.sun ? sun : moon}
    <path d="M0 280 C 70 255 140 262 210 276 S 330 262 400 268 V330 H0z" fill="#000" opacity=".28"/>
    <g fill="#000" opacity=".38"><path d="M276 282v-16a11 11 0 0 1 22 0v16z"/><rect x="304" y="246" width="5" height="36"/><path d="M306.5 240l3 6h-6z"/><path d="M287 250v5" stroke="#000" stroke-width="2"/></g>
    <path d="M0 300 C 90 280 170 290 240 300 S 350 292 400 296 V330 H0z" fill="#000" opacity=".42"/>
  </svg>`;
}

async function render() {
  const place = await currentPlace(), now = Date.now(), today = dayIn(place.tz, now), times = timesOn(today, place);
  const h = hijriOf(today.y, today.m, today.d), next = nextPrayer(place, now);
  const tone = skyAt(now, times), body = bodyAt(now, times);
  main.innerHTML = `
    <div class="col">
      <section class="sky" aria-label="${t("today")}">
        ${skySVG(tone, body, tone.night)}
        <h1 class="hijri" id="hijri"></h1>
        <p class="greg" id="greg"></p>
        <div class="pill" id="pill"></div>
        <div id="chip"></div>
      </section>
      <div class="section-h">${t("prayerTimes")}</div>
      <div class="times" id="times"></div>
      <div class="section-h">${t("tools")}</div>
      <div class="tiles" id="tiles"></div>
      <div class="section-h">${t("appName")}</div>
      <figure class="ayah" style="margin:0"><p id="ayah"></p><small id="ayahRef"></small></figure>
      <p class="note">${t("appPitch")}</p>
      <p style="margin:14px 4px 0"><a class="btn" href="${APP_STORE}">${icon("apple")}<span>${t("getApp")}</span></a></p>
    </div>`;
  document.getElementById("hijri").textContent = formatHijri(h);
  document.getElementById("greg").textContent = fmtDate(now, place.tz);
  document.getElementById("chip").append(placeChip(place, "place"));
  const pill = document.getElementById("pill");
  const tick = () => {
    const n = nextPrayer(place);
    pill.innerHTML = n ? `<span>${t("nextPrayer")}:</span><b></b><span class="num"></span>` : "";
    if (n) { pill.querySelector("b").textContent = `${prayerLabel(n.kind, n.day)} ${fmtTime(n.time, place.tz)}`; pill.querySelector(".num").textContent = `${t("inTime")} ${countdown(n.time - Date.now())}`; }
  };
  tick(); setInterval(tick, 15000);
  const box = document.getElementById("times");
  if (times) for (const k of PRAYERS) {
    const el = document.createElement("div");
    el.className = "time" + (next && next.kind === k && next.day.d === today.d ? " next" : times[k] < now ? " past" : "");
    el.innerHTML = `<small></small><b class="num"></b>`;
    el.firstChild.textContent = prayerLabel(k, today); el.lastChild.textContent = fmtTime(times[k], place.tz);
    box.append(el);
  }
  const tiles = document.getElementById("tiles");
  for (const [id, href, [c1, c2], art] of TILES) {
    let svg = art;
    if (art === "MOON") {
      const mi = moonInfo(now), k = 1 - 2 * mi.illumination, rx = Math.abs(k) * 26, r = mi.waxing;
      svg = `<circle cx="50" cy="50" r="26" fill="#fff" opacity=".12"/><path d="M50 24 A26 26 0 0 ${r ? 1 : 0} 50 76 A${rx} 26 0 0 ${(k > 0) === r ? 0 : 1} 50 24Z" fill="#F4EFE6"/>`;
    }
    svg = svg.replace("DAY", int(h.day));
    const a = document.createElement("a");
    a.className = "tile"; a.href = href.startsWith("http") ? href : ROOT + href;
    a.innerHTML = `<i style="background:linear-gradient(160deg,${c1},${c2})"><svg viewBox="0 0 100 100" aria-hidden="true">${svg}</svg></i><span></span>`;
    a.lastChild.textContent = t(id === "getApp" ? "appTile" : id);
    tiles.append(a);
  }
  document.getElementById("ayah").textContent = BRAND_AYAH.text;
  document.getElementById("ayahRef").textContent = `(${isAr() ? BRAND_AYAH.suraAr : BRAND_AYAH.suraEn}: ${int(BRAND_AYAH.aya)}) · ${t("ayahSource")}`;
}
render();
addEventListener("placechange", render);
