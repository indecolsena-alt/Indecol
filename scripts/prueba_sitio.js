/* Prueba automática de Indecol.
   Uso:   node scripts/prueba_sitio.js [URL] [ruta-del-navegador]
   Ej.:   node scripts/prueba_sitio.js http://localhost:8080/index.html "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
   Requiere:  npm install puppeteer-core
   Revisa, en modo claro y oscuro: errores de JavaScript, desbordes horizontales, texto con poco contraste,
   los filtros principales, la ubicación y, si se sirve por http, el manifest y el service worker. */
const puppeteer = require("puppeteer-core");
const URL_SITIO = process.argv[2] || "http://localhost:8080/index.html";
const NAVEGADOR = process.argv[3] || process.env.NAVEGADOR || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const pausa = ms => new Promise(r => setTimeout(r, ms));
const PAGINAS = ["inicio", "analisis", "tu-zona", "jovenes", "delitos", "historia-delictiva", "dashboard", "informe-r", "guia", "grupo-de-trabajo"];
let fallos = 0;
const ok = (c, m) => { console.log((c ? "  OK   " : "  FALLA ") + m); if (!c) fallos++; };

const CONTRASTE = () => {
  const P = c => { const m = c.match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] } : { a: 0 }; };
  const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const fondo = e => {
    let col = { r: 11, g: 24, b: 38 }; const ch = []; for (let n = e; n; n = n.parentElement) ch.push(n);
    for (const n of ch.reverse()) { const c = P(getComputedStyle(n).backgroundColor); if (c.a > 0) col = { r: col.r * (1 - c.a) + c.r * c.a, g: col.g * (1 - c.a) + c.g * c.a, b: col.b * (1 - c.a) + c.b * c.a }; }
    return col;
  };
  const malos = [];
  document.querySelectorAll(".pg.active *").forEach(e => {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const r = e.getBoundingClientRect(); if (r.width < 8 || r.height < 8) return;
    const cs = getComputedStyle(e); if (cs.visibility === "hidden" || +cs.opacity === 0 || e.closest("svg,video,canvas,.ix")) return;
    // los degradados y las imágenes de fondo no se pueden medir con este método
    for (let n = e; n; n = n.parentElement) { if (getComputedStyle(n).backgroundImage !== "none") return; }
    const a = L(P(cs.color)), b = L(fondo(e)), cr = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (cr < 2.2) malos.push(e.tagName.toLowerCase() + "." + String(e.className).trim().split(/\s+/).slice(0, 2).join("."));
  });
  return [...new Set(malos)].slice(0, 8);
};

(async () => {
  const nav = await puppeteer.launch({ executablePath: NAVEGADOR, headless: "new", args: ["--allow-file-access-from-files", "--no-sandbox"] });
  try {
    for (const tema of ["claro", "oscuro"]) {
      console.log(`\n== Tema ${tema} ==`);
      const pg = await nav.newPage(); await pg.setViewport({ width: 1280, height: 900 });
      const errores = []; pg.on("pageerror", e => errores.push(e.message));
      await pg.evaluateOnNewDocument(t => { try { sessionStorage.setItem("indecol_intro", "1"); localStorage.setItem("indecol_tema", t); } catch {} }, tema);
      await pg.goto(URL_SITIO, { waitUntil: "load" }); await pausa(3000);
      for (const p of PAGINAS) {
        await pg.evaluate(h => { location.hash = "#" + h; }, p); await pausa(1800);
        const sobra = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        ok(sobra <= 2, `${p}: sin desborde horizontal`);
        if (tema === "oscuro") {
          const malos = await pg.evaluate(CONTRASTE);
          ok(malos.length === 0, `${p}: textos legibles${malos.length ? " -> " + malos.join(", ") : ""}`);
        }
      }
      ok(errores.length === 0, "sin errores de JavaScript" + (errores.length ? ": " + errores[0] : ""));
      await pg.close();
    }

    console.log("\n== Filtros ==");
    const pg = await nav.newPage(); await pg.setViewport({ width: 1280, height: 900 });
    await pg.evaluateOnNewDocument(() => { try { sessionStorage.setItem("indecol_intro", "1"); } catch {} });
    await pg.goto(URL_SITIO + "#analisis", { waitUntil: "load" }); await pausa(3000);
    const cambia = async (sel, leer) => {
      const antes = await pg.evaluate(leer);
      await pg.evaluate(s => { const e = document.querySelector(s); e.selectedIndex = Math.min(2, e.options.length - 1); e.dispatchEvent(new Event("change", { bubbles: true })); }, sel);
      await pausa(700);
      return antes !== await pg.evaluate(leer);
    };
    ok(await cambia("#analysisYearFrom", () => document.querySelector(".analysis-kpis,.analysis-findings")?.innerText), "Análisis: filtro de años actualiza los resultados");
    const dup = await pg.evaluate(() => { const [a, b] = ["departmentCompareA", "departmentCompareB"].map(i => document.getElementById(i)); return [...b.options].some(o => o.value === a.value && !o.disabled && !o.hidden); });
    ok(!dup, "Comparar departamentos: B no repite lo elegido en A");
    await pg.evaluate(() => { location.hash = "#tu-zona"; }); await pausa(2500);
    const ficha = () => document.querySelector(".zone-mapa-ficha")?.innerText;
    ok(await cambia("#zoneDepartment", ficha), "Tu zona: el departamento actualiza la ficha");
    ok(await cambia("#zoneYearFrom", ficha), "Tu zona: los años actualizan la ficha");

    console.log("\n== Ubicación ==");
    try { await nav.defaultBrowserContext().overridePermissions(/^file:/.test(URL_SITIO) ? "file:///" : new URL(URL_SITIO).origin, ["geolocation"]); } catch {}
    for (const [lugar, lat, lon, esperado] of [["Soledad", 10.9184, -74.7646, "Soledad"], ["Barranquilla", 10.9639, -74.7964, "Barranquilla"], ["Medellín", 6.2442, -75.5812, "Medell"]]) {
      await pg.setGeolocation({ latitude: lat, longitude: lon, accuracy: 20 });
      await pg.evaluate(() => document.getElementById("resetZoneFilters").click()); await pausa(400);
      await pg.evaluate(() => document.getElementById("zoneUbicacion").click()); await pausa(3500);
      const t = await pg.evaluate(() => document.getElementById("zoneUbicacionEstado").innerText);
      ok(t.includes(esperado), `Ubicación en ${lugar}: "${t.slice(0, 60)}"`);
    }

    if (/^https?:/.test(URL_SITIO)) {
      console.log("\n== App instalable ==");
      const base = URL_SITIO.replace(/[^/]*$/, "");
      const man = await pg.evaluate(async b => { const r = await fetch(b + "manifest.webmanifest"); return r.ok ? r.json() : null; }, base);
      ok(man && man.icons?.length >= 2 && man.start_url, "manifest.webmanifest válido");
      await pg.goto(URL_SITIO, { waitUntil: "load" }); await pausa(3000);
      const sw = await pg.evaluate(async () => Boolean(await navigator.serviceWorker?.getRegistration()));
      ok(sw, "service worker registrado");
    }
    await pg.close();
  } finally { await nav.close(); }
  console.log(fallos ? `\n${fallos} comprobación(es) fallaron.` : "\nTodo en orden.");
  process.exit(fallos ? 1 : 0);
})();
