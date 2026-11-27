import { shell, t, isAr, int, currentPlace, placeChip, dayIn, hijriOf, hijriMonthName, fmtDate, fmtTime, timesOn, nextPrayer,
  prayerLabel, countdown, PRAYERS, setting, save, icon, weekdayName, isFriday } from "../app.js";
import { METHODS, defaultMethod } from "../prayer.js";

shell("prayer");
const main = document.getElementById("main");
let monthOffset = 0;

async function render() {
  const place = await currentPlace(), now = Date.now(), today = dayIn(place.tz, now), times = timesOn(today, place);
  const method = setting("method", "auto"), madhab = setting("madhab", "shafi");
  const used = times?.method || (method === "auto" ? defaultMethod(place.cc) : method);
  const name = (k) => METHODS[k][isAr() ? "ar" : "en"];
  main.innerHTML = `
    <h1 class="page">${t("prayerTimes")}</h1>
    <p class="lead">${t("prayerLead")}</p>
    <div class="row noprint" id="chips" style="margin:0 2px 14px"></div>
    <div class="grid2">
      <section class="panel">
        <div class="row"><b id="todayLbl"></b><span class="spacer"></span><span class="faint" id="hijriLbl"></span></div>
        <div class="times" id="times" style="margin-top:12px"></div>
        <p class="note" id="nextLbl"></p>
        <p class="note" id="estLbl" hidden>${t("estimated")}</p>
      </section>
      <section class="panel noprint">
        <div class="stack">
          <label class="field"><span>${t("method")}</span><select id="method"></select></label>
          <div class="field"><span>${t("asrMethod")}</span>
            <div class="seg" role="group"><button data-m="shafi">${t("majority")}</button><button data-m="hanafi">${t("hanafi")}</button></div></div>
          <p class="note" id="ramadanNote" hidden>${t("ramadanIsha")}</p>
        </div>
      </section>
    </div>
    <div class="section-h">${t("monthTable")}</div>
    <section class="panel">
      <div class="cal-head noprint">
        <button class="icon-btn" id="prevM" data-t-label="prev">${icon(isAr() ? "chevS" : "chevE")}</button>
        <h2 id="monthTitle"></h2>
        <button class="icon-btn" id="nextM" data-t-label="next">${icon(isAr() ? "chevE" : "chevS")}</button>
      </div>
      <p class="faint" id="tzLbl" style="margin:6px 0 10px;text-align:center;font-size:.85rem"></p>
      <div class="table-wrap"><table class="tt" id="table"></table></div>
      <p class="noprint" style="margin:14px 0 0"><button class="btn ghost small" id="printBtn">${icon("print")}<span>${t("print")}</span></button></p>
    </section>`;

  document.getElementById("chips").append(placeChip(place));
  document.getElementById("todayLbl").textContent = fmtDate(now, place.tz);
  const h = hijriOf(today.y, today.m, today.d);
  document.getElementById("hijriLbl").textContent = `${int(h.day)} ${hijriMonthName(h.month)} ${int(h.year)} ${t("ah")}`;
  const next = nextPrayer(place, now), box = document.getElementById("times");
  if (times) {
    for (const k of PRAYERS) {
      const el = document.createElement("div");
      el.className = "time" + (next && next.kind === k && next.day.d === today.d ? " next" : times[k] < now ? " past" : "");
      el.innerHTML = `<small></small><b class="num"></b>`;
      el.firstChild.textContent = prayerLabel(k, today); el.lastChild.textContent = fmtTime(times[k], place.tz);
      box.append(el);
    }
    document.getElementById("estLbl").hidden = !times.estimated;
  }
  const nextLbl = document.getElementById("nextLbl");
  const tick = () => { const n = nextPrayer(place); nextLbl.textContent = n ? `${t("nextPrayer")}: ${prayerLabel(n.kind, n.day)} ${fmtTime(n.time, place.tz)} — ${t("inTime")} ${countdown(n.time - Date.now())}` : ""; };
  tick(); clearInterval(render.timer); render.timer = setInterval(tick, 15000);

  const sel = document.getElementById("method");
  const auto = document.createElement("option");
  auto.value = "auto"; auto.textContent = `${t("methodAuto")} — ${name(defaultMethod(place.cc))}`; sel.append(auto);
  for (const k of Object.keys(METHODS)) { const o = document.createElement("option"); o.value = k; o.textContent = name(k); sel.append(o); }
  sel.value = method;
  sel.onchange = () => { save("method", sel.value); render(); };
  document.querySelectorAll("[data-m]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.m === madhab));
    b.onclick = () => { save("madhab", b.dataset.m); render(); };
  });
  document.getElementById("ramadanNote").hidden = used !== "ummAlQura";

  // the month table (Gregorian month, with the Hijri date of each day)
  const base = new Date(Date.UTC(today.y, today.m - 1 + monthOffset, 1));
  const y = base.getUTCFullYear(), m = base.getUTCMonth() + 1, len = new Date(Date.UTC(y, m, 0)).getUTCDate();
  document.getElementById("monthTitle").textContent = new Intl.DateTimeFormat(isAr() ? "ar-u-nu-arab-ca-gregory" : "en-GB-u-ca-gregory",
    { month: "long", year: "numeric", timeZone: "UTC" }).format(base);
  document.getElementById("tzLbl").textContent = `${t("timesIn")} ${place.tz.replace(/_/g, " ")} · ${name(used)}`;
  const table = document.getElementById("table");
  const head = `<thead><tr><th>${t("date")}</th><th>${t("hijri")}</th>${PRAYERS.map((k) => `<th>${t(k)}</th>`).join("")}</tr></thead>`;
  const rows = [];
  for (let d = 1; d <= len; d++) {
    const day = { y, m, d }, tt = timesOn(day, place), hh = hijriOf(y, m, d);
    const cls = [y === today.y && m === today.m && d === today.d ? "today" : "", isFriday(day) ? "fri" : ""].join(" ").trim();
    const cells = PRAYERS.map((k) => `<td>${tt ? fmtTime(tt[k], place.tz) : "—"}</td>`).join("");
    rows.push(`<tr class="${cls}"><td>${weekdayName(y, m, d, "short")} ${int(d)}</td><td>${int(hh.day)} ${hijriMonthName(hh.month)}</td>${cells}</tr>`);
  }
  table.innerHTML = head + "<tbody>" + rows.join("") + "</tbody>";
  document.getElementById("prevM").onclick = () => { monthOffset--; render(); };
  document.getElementById("nextM").onclick = () => { monthOffset++; render(); };
  document.getElementById("printBtn").onclick = () => print();
}
render();
addEventListener("placechange", () => { monthOffset = 0; render(); });
