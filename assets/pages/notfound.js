import { shell, t, ROOT } from "../app.js";
shell("");
document.getElementById("main").innerHTML = `<div class="col" style="text-align:center;padding:60px 0">
  <h1 class="page">${t("notFound")}</h1><p><a class="btn" href="${ROOT}index.html">${t("goHome")}</a></p></div>`;
