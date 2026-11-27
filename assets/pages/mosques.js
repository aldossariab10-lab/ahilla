import { shell, t, isAr, currentPlace, placeChip, icon, num, distanceKm } from "../app.js";

shell("mosques");
const main = document.getElementById("main");

// Google Maps shows the map. Google's keyless embed can't search "mosques near here" reliably, so the list of nearby
// mosques comes from OpenStreetMap (Overpass API, free, no key) and each one is pinned on Google Maps by its coordinates.
// With a Maps Embed API key (free, from Google Cloud) set here, the official Embed API is used for the pin instead.
export const GOOGLE_MAPS_EMBED_KEY = "";
const OVERPASS = "https://overpass-api.de/api/interpreter";

function pinURL(lat, lon, zoom = 16) {
  const hl = isAr() ? "ar" : "en";
  if (GOOGLE_MAPS_EMBED_KEY) {
    const u = new URL("https://www.google.com/maps/embed/v1/place");
    u.search = new URLSearchParams({ key: GOOGLE_MAPS_EMBED_KEY, q: `${lat},${lon}`, zoom: String(zoom), language: hl });
    return u.href;
  }
  const u = new URL("https://maps.google.com/maps");
  u.search = new URLSearchParams({ q: `${lat},${lon}`, z: String(zoom), hl, output: "embed" });
  return u.href;
}

const searchLink = (lat, lon) => `https://www.google.com/maps/search/${encodeURIComponent(t("mosqueQuery"))}/@${lat},${lon},15z`;
const googleLink = (lat, lon) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
const walkLink = (lat, lon) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;

// Only a rounded point (about 100 m) leaves the browser, and only to OpenStreetMap's public Overpass server.
async function nearbyMosques(lat, lon) {
  const la = lat.toFixed(3), lo = lon.toFixed(3);
  for (const r of [2500, 6000, 15000]) {
    const q = `[out:json][timeout:20];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${r},${la},${lo});` +
      `way["amenity"="place_of_worship"]["religion"="muslim"](around:${r},${la},${lo}););out center 80;`;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
    const res = await fetch(OVERPASS, { method: "POST", body: new URLSearchParams({ data: q }), signal: ctl.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) throw new Error(String(res.status));
    const els = (await res.json()).elements || [];
    const list = els.map((e) => {
      const p = e.type === "node" ? e : e.center || {};
      const tg = e.tags || {};
      return { lat: p.lat, lon: p.lon, name: (isAr() ? tg["name:ar"] || tg.name : tg["name:en"] || tg.name) || "" };
    }).filter((m) => Number.isFinite(m.lat) && Number.isFinite(m.lon))
      .map((m) => ({ ...m, km: distanceKm(lat, lon, m.lat, m.lon) }))
      .sort((a, b) => a.km - b.km);
    if (list.length >= 3 || r === 15000) return list.slice(0, 40);
  }
  return [];
}

const fmtKm = (km) => (km < 1 ? `${num(Math.round(km * 1000 / 10) * 10)} ${t("meters")}` : `${num(km, 1)} ${t("km")}`);

let token = 0;
async function render() {
  const mine = ++token;
  const place = await currentPlace();
  main.innerHTML = `
    <h1 class="page">${t("mosques")}</h1>
    <p class="lead">${t("mosquesLead")}</p>
    <div class="row" id="chips" style="margin:0 2px 14px"></div>
    <iframe class="map" id="map" title="${t("mosques")}" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
    <div class="row" style="margin-top:14px" id="links"></div>
    <section class="panel" style="margin-top:14px">
      <h2 class="section-h">${t("nearestMosques")}</h2>
      <p class="muted" id="status">${t("loadingMosques")}</p>
      <ul class="list" id="mosqueList"></ul>
    </section>
    <p class="note">${t("mapNote")}</p>`;
  document.getElementById("chips").append(placeChip(place));
  const map = document.getElementById("map"), links = document.getElementById("links");
  const show = (m) => {
    map.src = pinURL(m.lat.toFixed(5), m.lon.toFixed(5), m.zoom || 16);
    links.innerHTML = `
      <a class="btn" target="_blank" rel="noopener" href="${searchLink(place.lat, place.lon)}">${icon("mosques")}<span>${t("mosquesInGoogle")}</span></a>
      ${m.zoom ? "" : `<a class="btn ghost" target="_blank" rel="noopener" href="${googleLink(m.lat, m.lon)}"><span>${t("openGoogle")}</span></a>`}
      ${m.zoom ? "" : `<a class="btn ghost" target="_blank" rel="noopener" href="${walkLink(m.lat, m.lon)}"><span>${t("walkThere")}</span></a>`}`;
    document.querySelectorAll("#mosqueList button").forEach((b) => b.setAttribute("aria-current", b.dataset.key === `${m.lat},${m.lon}` ? "true" : "false"));
  };
  show({ lat: place.lat, lon: place.lon, zoom: 14 });

  const status = document.getElementById("status"), ul = document.getElementById("mosqueList");
  let list;
  try { list = await nearbyMosques(place.lat, place.lon); } catch { list = null; }
  if (mine !== token) return;
  // The list is an extra: when OpenStreetMap's server is busy or finds nothing, the panel goes and the Google button stays.
  if (!list || !list.length) { status.closest("section").remove(); return; }
  status.remove();
  for (const m of list) {
    const li = document.createElement("li");
    li.style.padding = "0";
    const b = document.createElement("button");
    b.className = "mosque-row";
    b.dataset.key = `${m.lat},${m.lon}`;
    b.innerHTML = `<span>${icon("mosques")}<span class="mname"></span></span><small class="num">${fmtKm(m.km)}</small>`;
    b.querySelector(".mname").textContent = m.name || t("unnamedMosque");
    b.addEventListener("click", () => { show(m); map.scrollIntoView({ behavior: "smooth", block: "center" }); });
    li.append(b);
    ul.append(li);
  }
  show(list[0]);
}
render();
addEventListener("placechange", render);
