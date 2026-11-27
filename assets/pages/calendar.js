import { shell, t, isAr, int, currentPlace, dayIn, hijriOf, gregorianOf, hijriMonthLength, hijriMonthName, formatHijri, fmtDate,
  setting, save, icon, HIJRI_MONTHS } from "../app.js";

shell("calendar");
const main = document.getElementById("main");
let view = null;   // {year, month} of the Hijri month shown

// The app's occasions (Shared/Hijri/IslamicEvents.swift), plus the white days of every month.
const HIJRI_EVENTS = [["hijriNewYear", 1, 1], ["tasua", 1, 9], ["ashura", 1, 10], ["ramadan", 9, 1], ["lastTen", 9, 21], ["eidFitr", 10, 1],
  ["shawwal6", 10, 2], ["dhulHijjah", 12, 1], ["tarwiyah", 12, 8], ["arafah", 12, 9], ["eidAdha", 12, 10], ["tashreeq", 12, 11]];
const SAUDI_EVENTS = [["foundingDay", 2, 22], ["flagDay", 3, 11], ["nationalDay", 9, 23]];

const gregLabel = (g, opts) => new Intl.DateTimeFormat(isAr() ? "ar-u-nu-arab-ca-gregory" : "en-GB-u-ca-gregory", { ...opts, timeZone: "UTC" }).format(Date.UTC(g.y, g.m - 1, g.d, 12));

async function render() {
  const place = await currentPlace(), today = dayIn(place.tz), th = hijriOf(today.y, today.m, today.d);
  view ??= { year: th.year, month: th.month };
  const adj = setting("hijriAdj", 0);
  const first = gregorianOf(view.year, view.month, 1);
  const len = hijriMonthLength(view.year, view.month);
  main.innerHTML = `
    <h1 class="page">${t("calendar")}</h1>
    <p class="lead">${t("calLead")}</p>
    <div class="grid2">
      <section class="panel">
        <div class="cal-head">
          <button class="icon-btn" id="prevM" data-t-label="prev">${icon(isAr() ? "chevS" : "chevE")}</button>
          <h2 id="title"></h2>
          <button class="icon-btn" id="nextM" data-t-label="next">${icon(isAr() ? "chevE" : "chevS")}</button>
        </div>
        <p class="faint" id="gspan" style="margin:2px 0 0;text-align:center;font-size:.9rem"></p>
        <div class="cal" id="grid"></div>
        <div class="row" style="margin-top:12px"><button class="btn ghost small" id="todayBtn">${t("backToday")}</button></div>
        <div class="section-h" style="margin-inline:0">${t("occasions")}</div>
        <ul class="events" id="events"></ul>
      </section>
      <div class="stack">
        <section class="panel">
          <b>${t("converter")}</b>
          <div class="stack" style="margin-top:10px">
            <label class="field"><span>${t("gToH")}</span><input type="date" id="gIn"></label>
            <p class="display" id="gOut" style="font-size:1.5rem;margin:0"></p>
            <div class="field"><span>${t("hToG")}</span>
              <div class="row">
                <input type="number" id="hd" min="1" max="30" style="width:76px" aria-label="${t("dayOf")}">
                <select id="hm" aria-label="${t("month")}"></select>
                <input type="number" id="hy" min="1300" max="1600" style="width:100px" aria-label="${t("year")}">
              </div></div>
            <p class="display" id="hOut" style="font-size:1.5rem;margin:0"></p>
          </div>
        </section>
        <section class="panel">
          <label class="field"><span>${t("adjust")}</span>
            <div class="seg" role="group" id="adj">${[-2, -1, 0, 1, 2].map((v) => `<button data-v="${v}">${v > 0 ? "+" : ""}${int(v)}</button>`).join("")}</div></label>
          <p class="note">${t("adjustNote")}</p>
        </section>
      </div>
    </div>`;
  document.getElementById("title").textContent = `${hijriMonthName(view.month)} ${int(view.year)}\u00a0${t("ah")}`;
  const grid = document.getElementById("grid");
  if (!first) { grid.outerHTML = `<p class="note err">${t("outOfRange")}</p>`; wire(); return; }
  const last = gregorianOf(view.year, view.month, len);
  document.getElementById("gspan").textContent = `${gregLabel(first, { day: "numeric", month: "long" })} – ${gregLabel(last, { day: "numeric", month: "long", year: "numeric" })}`;

  // weekday headers start on Saturday in Arabic (as in Saudi calendars), Sunday in English
  const startDow = isAr() ? 6 : 0;
  const AR_SHORT = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
  const enFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
  for (let i = 0; i < 7; i++) {
    const dow = (startDow + i) % 7, el = document.createElement("div"); el.className = "wd";
    el.textContent = isAr() ? AR_SHORT[dow] : enFmt.format(Date.UTC(2026, 10, 1 + dow));   // 1 Nov 2026 is a Sunday
    grid.append(el);
  }
  const lead = (new Date(Date.UTC(first.y, first.m - 1, first.d)).getUTCDay() - startDow + 7) % 7;
  for (let i = 0; i < lead; i++) grid.append(document.createElement("span"));
  const events = [];
  for (let d = 1; d <= len; d++) {
    const g = new Date(Date.UTC(first.y, first.m - 1, first.d + d - 1)), gd = { y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate() };
    const el = document.createElement("div");
    const evs = HIJRI_EVENTS.filter(([, m, dd]) => m === view.month && dd === d).map(([k]) => k);
    if (place.cc === "SA") evs.push(...SAUDI_EVENTS.filter(([, m, dd]) => m === gd.m && dd === gd.d).map(([k]) => k));
    el.className = "d" + (gd.y === today.y && gd.m === today.m && gd.d === today.d ? " today" : "") + (evs.length ? " ev" : "") + (d >= 13 && d <= 15 && view.month !== 12 ? " white" : "");
    el.innerHTML = `<b></b><small></small>`;
    el.firstChild.textContent = int(d);
    el.lastChild.textContent = int(gd.d);
    if (gd.d === 1) el.lastChild.style.color = "var(--gold)";
    if (evs.length) el.title = evs.map((k) => t("ev_" + k)).join("، ");
    grid.append(el);
    for (const k of evs) events.push([k, d, gd]);
    if (d === 13 && view.month !== 12) events.push(["white", d, gd]);   // 13 Dhu al-Hijjah is a day of Tashreeq
  }
  const ul = document.getElementById("events");
  events.sort((a, b) => a[1] - b[1]);
  if (!events.length) ul.innerHTML = `<li class="faint">${t("noOccasions")}</li>`;
  for (const [k, d, gd] of events) {
    const li = document.createElement("li");
    li.innerHTML = `<span><b></b> <span class="faint"></span></span>`;
    li.querySelector("b").textContent = t("ev_" + k);
    li.querySelector(".faint").textContent = `${int(d)} ${hijriMonthName(view.month)} · ${gregLabel(gd, { weekday: "long", day: "numeric", month: "long" })}`;
    ul.append(li);
  }
  wire();

  function wire() {
    document.getElementById("prevM").onclick = () => { view = view.month === 1 ? { year: view.year - 1, month: 12 } : { year: view.year, month: view.month - 1 }; render(); };
    document.getElementById("nextM").onclick = () => { view = view.month === 12 ? { year: view.year + 1, month: 1 } : { year: view.year, month: view.month + 1 }; render(); };
    document.getElementById("todayBtn") && (document.getElementById("todayBtn").onclick = () => { view = null; render(); });
    document.querySelectorAll("#adj button").forEach((b) => {
      b.setAttribute("aria-pressed", String(+b.dataset.v === adj));
      b.onclick = () => { save("hijriAdj", +b.dataset.v); view = null; render(); };
    });
    // converter
    const gIn = document.getElementById("gIn"), gOut = document.getElementById("gOut");
    const iso = (g) => `${g.y}-${String(g.m).padStart(2, "0")}-${String(g.d).padStart(2, "0")}`;
    gIn.value = iso(today);
    const convG = () => {
      const [y, m, d] = gIn.value.split("-").map(Number);
      if (!y) { gOut.textContent = ""; return; }
      const h = hijriOf(y, m, d);
      gOut.textContent = h.year >= 1300 && h.year <= 1600 ? formatHijri(h) : t("outOfRange");
    };
    gIn.oninput = convG; convG();
    const hd = document.getElementById("hd"), hm = document.getElementById("hm"), hy = document.getElementById("hy"), hOut = document.getElementById("hOut");
    HIJRI_MONTHS[isAr() ? "ar" : "en"].forEach((n, i) => { const o = document.createElement("option"); o.value = i + 1; o.textContent = n; hm.append(o); });
    hd.value = th.day; hm.value = th.month; hy.value = th.year;
    const convH = () => {
      const y = +hy.value, m = +hm.value, d = +hd.value;
      if (!(y >= 1300 && y <= 1600) || !(d >= 1 && d <= 30)) { hOut.textContent = t("outOfRange"); return; }
      const g = d <= hijriMonthLength(y, m) ? gregorianOf(y, m, d) : null;
      hOut.textContent = g ? gregLabel(g, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : t("outOfRange");
    };
    [hd, hm, hy].forEach((el) => { el.oninput = convH; });
    convH();
  }
}
render();
addEventListener("placechange", () => { view = null; render(); });
