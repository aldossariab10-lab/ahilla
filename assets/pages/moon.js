import { shell, t, isAr, num, int, currentPlace, placeChip, dayIn, hijriOf, hijriMonthName, fmtDate, fmtTime } from "../app.js";
import { moonInfo, phaseKey, moonSVG, upcomingPhases } from "../astro.js";

shell("moon");
const main = document.getElementById("main");
const PH = { new: "phNew", firstQuarter: "phFirst", full: "phFull", lastQuarter: "phLast" };

async function render() {
  const place = await currentPlace(), now = Date.now(), mi = moonInfo(now), today = dayIn(place.tz, now), h = hijriOf(today.y, today.m, today.d);
  main.innerHTML = `
    <div class="col">
      <h1 class="page">${t("moon")}</h1>
      <p class="lead">${t("moonLead")}</p>
      <div class="row" id="chips" style="margin:0 2px 14px"></div>
      <section class="panel" style="text-align:center">
        <div class="moon-figure" id="fig"></div>
        <div class="display" style="font-size:2rem">${t(phaseKey(mi))}</div>
        <div class="stat" style="margin-top:14px">
          <div><b class="num">${new Intl.NumberFormat(isAr() ? "ar-u-nu-arab" : "en-US", { style: "percent" }).format(mi.illumination)}</b><small>${t("illumination")}</small></div>
          <div><b class="num">${num(mi.age, 1)}</b><small>${t("age")} (${t("daysUnit")})</small></div>
          <div><b class="num">${int(h.day)}</b><small>${hijriMonthName(h.month)}</small></div>
        </div>
      </section>
      <div class="section-h">${t("upcoming")}</div>
      <section class="panel"><ul class="list" id="phases"></ul></section>
    </div>`;
  document.getElementById("chips").append(placeChip(place));
  document.getElementById("fig").innerHTML = moonSVG(mi, 240, "#F4EFE6", "#2A3042");
  const ul = document.getElementById("phases");
  for (const p of upcomingPhases(now, 8)) {
    const li = document.createElement("li");
    li.innerHTML = `<span></span><span class="muted num"></span>`;
    li.firstChild.textContent = t(PH[p.phase]);
    li.lastChild.textContent = `${fmtDate(p.date, place.tz, { weekday: "short", day: "numeric", month: "long" })} · ${fmtTime(p.date, place.tz)}`;
    ul.append(li);
  }
}
render();
addEventListener("placechange", render);
