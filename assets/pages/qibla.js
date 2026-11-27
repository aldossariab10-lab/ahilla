import { shell, t, isAr, num, int, currentPlace, placeChip, icon } from "../app.js";
import { qibla, distanceKm, KAABA } from "../prayer.js";

shell("qibla");
const main = document.getElementById("main");
let heading = null, listening = false;

function dial(bearing) {
  const ticks = [];
  for (let a = 0; a < 360; a += 10) {
    const long = a % 90 === 0, r1 = long ? 124 : 130, r2 = 138, s = Math.sin(a * Math.PI / 180), c = -Math.cos(a * Math.PI / 180);
    ticks.push(`<line x1="${150 + r1 * s}" y1="${150 + r1 * c}" x2="${150 + r2 * s}" y2="${150 + r2 * c}" stroke="var(${long ? "--gold" : "--text3"})" stroke-width="${long ? 2.5 : 1.2}" stroke-linecap="round"/>`);
  }
  const letters = [["n", 0], ["e", 90], ["s", 180], ["w", 270]].map(([k, a]) => {
    const s = Math.sin(a * Math.PI / 180), c = -Math.cos(a * Math.PI / 180);
    return `<text x="${150 + 106 * s}" y="${150 + 106 * c + 6}" text-anchor="middle" font-size="17" font-weight="700" fill="var(${k === "n" ? "--pink" : "--text2"})">${t(k)}</text>`;
  }).join("");
  const kx = 150 + 138 * Math.sin(bearing * Math.PI / 180), ky = 150 - 138 * Math.cos(bearing * Math.PI / 180);
  return `<svg viewBox="0 0 300 300" role="img" aria-label="${t("qibla")} ${num(bearing)}°">
    <circle cx="150" cy="150" r="146" fill="var(--surface)" stroke="var(--hair)"/>
    <g class="dial" id="dial">
      ${ticks.join("")}${letters}
      <line x1="150" y1="150" x2="${kx}" y2="${ky}" stroke="var(--gold)" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round"/>
      <g transform="translate(${kx} ${ky})"><rect x="-13" y="-13" width="26" height="26" rx="3" fill="#1E180E" stroke="var(--gold)" stroke-width="2"/><path d="M-13 -5h26" stroke="#E3BF7A" stroke-width="2.5"/></g>
    </g>
    <path d="M150 54 L162 150 L150 140 L138 150 Z" fill="var(--hl)"/>
    <circle cx="150" cy="150" r="7" fill="var(--hl)"/>
  </svg>`;
}

function applyHeading() {
  const d = document.getElementById("dial");
  if (d && heading != null) d.style.transform = `rotate(${-heading}deg)`;
}
function onOrient(e) {
  let h = null;
  if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading;          // iOS: degrees from magnetic north
  else if (e.absolute && typeof e.alpha === "number") h = (360 - e.alpha) % 360;       // Android absolute orientation
  if (h == null) return;
  const so = (screen.orientation && screen.orientation.angle) || 0;
  heading = (h + so) % 360;
  applyHeading();
}
async function startCompass() {
  const msg = document.getElementById("compassMsg");
  try {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== "granted") throw new Error("denied");
    }
    if (!listening) {
      addEventListener("deviceorientationabsolute", onOrient);
      addEventListener("deviceorientation", onOrient);
      listening = true;
    }
    msg.textContent = t("compassOn");
    setTimeout(() => { if (heading == null) msg.textContent = t("compassNone"); }, 2500);
  } catch { msg.textContent = t("compassNone"); }
}

async function render() {
  const place = await currentPlace(), b = qibla(place.lat, place.lon), km = distanceKm(place.lat, place.lon, KAABA.lat, KAABA.lon);
  main.innerHTML = `
    <div class="col">
      <h1 class="page">${t("qibla")}</h1>
      <p class="lead">${t("qiblaLead")}</p>
      <div class="row" id="chips" style="margin:0 2px 14px"></div>
      <section class="panel" style="text-align:center">
        <div class="big-num num">${num(b, 1)}°</div>
        <div class="muted">${t("fromNorth")}</div>
        <div class="compass">${dial(b)}</div>
        <p style="margin:14px 0 4px"><button class="btn" id="compassBtn">${icon("qibla")}<span>${t("compass")}</span></button></p>
        <p class="note" id="compassMsg"></p>
      </section>
      <section class="panel">
        <div class="row"><span class="muted">${t("distance")}</span><span class="spacer"></span><b class="num">${int(Math.round(km))} ${t("km")}</b></div>
        <p class="note">${t("compassNote")}</p>
      </section>
    </div>`;
  document.getElementById("chips").append(placeChip(place));
  document.getElementById("compassBtn").onclick = startCompass;
  applyHeading();
}
render();
addEventListener("placechange", render);
