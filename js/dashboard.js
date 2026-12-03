/* Dashboard 5S: resumen, indicadores, resultado por pilar, gráficos, ranking y registro */
(function () {
  const { CFG, nivel, obtenerDatos, redondear, hoyISO } = window.App5S;
  const $ = id => document.getElementById(id);
  // Paleta categórica en orden fijo: el color sigue a la entidad, no a su posición
  const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
  const GRIS = "#9aa3af";
  const META = CFG.SEMAFORO.VERDE_DESDE;
  const NOMBRE_S = Object.fromEntries(CFG.PILARES.map(p => [p.id, p.nombre]));
  const CORTO_S = Object.fromEntries(CFG.PILARES.map(p => [p.id, p.id.replace("S", "") + "S"]));
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  Chart.defaults.font.family = '"Figtree", "Segoe UI", system-ui, sans-serif';
  Chart.defaults.font.size = 12;
  Chart.defaults.color = "#5b6472";

  let datos = [], grafLineas = null, grafAreas = null, modoLineas = "Tienda", modoRanking = "tienda";

  const num = v => (v === "" || v === null || v === undefined || isNaN(Number(v))) ? null : Number(v);
  const prom = arr => { const a = arr.filter(x => x !== null && x !== undefined); return a.length ? redondear(a.reduce((s, x) => s + x, 0) / a.length) : null; };
  const pct = v => v === null ? "--" : Math.round(v) + "%";
  const chip = v => `<span class="chip nv-${nivel(v)}">${pct(v)}</span>`;
  const celda = v => `<td class="num">${chip(v)}</td>`;
  const barra = (v, meta) => `<div class="barra${meta ? " meta" : ""}" style="--meta:${META}%"><i class="${v === null ? "" : "f-" + nivel(v)}" style="width:${v || 0}%"></i></div>`;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const colorNivel = v => ({ rojo: "#c81e1e", amarillo: "#e09a12", verde: "#15803d" }[nivel(v)] || "#e2e5ea");

  function normalizar(f) {
    const r = Object.assign({}, f);
    r.Fecha = String(f.Fecha || "").slice(0, 10);
    CFG.PILARES.forEach(p => r["% " + p.id] = num(f["% " + p.id]));
    r["% Global"] = num(f["% Global"]);
    return r;
  }

  function filtrados() {
    const t = $("fTienda").value, a = $("fArea").value, d = $("fDesde").value, h = $("fHasta").value;
    return datos.filter(x => (!t || x.Tienda === t) && (!a || x["Área"] === a) && (!d || x.Fecha >= d) && (!h || x.Fecha <= h));
  }

  /* ---------- Ranking (última evaluación por tienda y área) ---------- */
  function ultimas(rows) {
    const m = {};
    rows.forEach(r => {
      const k = r.Tienda + "||" + r["Área"], prev = m[k];
      if (!prev || r.Fecha > prev.Fecha || (r.Fecha === prev.Fecha && String(r["Fecha registro"] || "") > String(prev["Fecha registro"] || ""))) m[k] = r;
    });
    return Object.values(m);
  }
  function ranking(rows, porTienda) {
    const grupos = {};
    ultimas(rows).forEach(r => { const k = porTienda ? r.Tienda : r.Tienda + " · " + r["Área"]; (grupos[k] = grupos[k] || []).push(r); });
    return Object.entries(grupos).map(([nombre, rs]) => {
      const o = { nombre, n: rs.length, fecha: rs.map(r => r.Fecha).sort().pop() };
      CFG.PILARES.forEach(p => o[p.id] = prom(rs.map(r => r["% " + p.id])));
      o.global = prom(rs.map(r => r["% Global"]));
      return o;
    }).sort((a, b) => (b.global ?? -1) - (a.global ?? -1));
  }

  /* ---------- Resumen en una frase ---------- */
  function pintarResumen(rows, rankT) {
    const g = prom(rows.map(r => r["% Global"]));
    $("global").textContent = pct(g);
    $("anillo").style.setProperty("--p", g || 0);
    $("anillo").style.setProperty("--c", colorNivel(g));
    if (!rows.length) {
      $("resumen").innerHTML = datos.length ? "No hay evaluaciones con los filtros seleccionados." : "Aún no hay evaluaciones registradas. Cuando los evaluadores guarden la primera, aquí aparecerán los resultados.";
      return;
    }
    const fechas = rows.map(r => r.Fecha).sort();
    const [y, m] = fechas[fechas.length - 1].split("-");
    const bajo = rankT.filter(r => r.global !== null && r.global < CFG.SEMAFORO.ROJO_HASTA).map(r => r.nombre);
    const cumplen = rankT.filter(r => r.global !== null && r.global >= META).length;
    let txt = `Corte a ${MESES[Number(m) - 1]} de ${y}: <b>${rows.length}</b> evaluaciones en <b>${rankT.length}</b> tienda(s), con un promedio global de <b>${pct(g)}</b>. `;
    txt += `<b>${cumplen}</b> de ${rankT.length} tienda(s) alcanzan la meta del ${META} %.`;
    if (bajo.length) txt += ` Por debajo del ${CFG.SEMAFORO.ROJO_HASTA} %: ${bajo.slice(0, 3).map(esc).join(", ")}${bajo.length > 3 ? " y otras" : ""}.`;
    $("resumen").innerHTML = txt;
  }

  /* ---------- Indicadores ---------- */
  function pintarKpis(rows, rankT) {
    const g = prom(rows.map(r => r["% Global"]));
    const porS = CFG.PILARES.map(p => ({ p, v: prom(rows.map(r => r["% " + p.id])) })).filter(x => x.v !== null).sort((a, b) => a.v - b.v);
    const bajo = rankT.filter(r => r.global !== null && r.global < CFG.SEMAFORO.ROJO_HASTA).length;
    const tarjetas = [
      { t: "Promedio global", v: pct(g), s: barra(g, true) + `<div style="margin-top:6px">Meta: ${META} %</div>` },
      { t: "Evaluaciones", v: rows.length, s: `${new Set(rows.map(r => r.Auditor)).size} evaluador(es)` },
      { t: "Tiendas evaluadas", v: rankT.length, s: `${rankT.filter(r => r.global !== null && r.global >= META).length} en meta` },
      { t: "Primer lugar", v: rankT.length ? esc(rankT[0].nombre) : "--", texto: true, s: rankT.length ? "Puntaje " + chip(rankT[0].global) : "" },
      { t: "Pilar más débil", v: porS.length ? porS[0].p.nombre : "--", texto: true, s: porS.length ? "Promedio " + chip(porS[0].v) : "" },
      { t: `Tiendas bajo ${CFG.SEMAFORO.ROJO_HASTA} %`, v: bajo, s: `de ${rankT.length} evaluada(s)` }
    ];
    $("kpis").innerHTML = tarjetas.map(k => `<div class="kpi"><div class="t">${k.t}</div><div class="v${k.texto ? " texto" : ""}">${k.v}</div><div class="s">${k.s}</div></div>`).join("");
  }

  /* ---------- Resultado por pilar ---------- */
  function pintarPilares(rows, rankT) {
    $("pilaresRes").innerHTML = CFG.PILARES.map(p => {
      const v = prom(rows.map(r => r["% " + p.id]));
      const peores = rankT.filter(r => r[p.id] !== null).sort((a, b) => a[p.id] - b[p.id]).slice(0, 4);
      return `<div class="pres">
        <div class="cab"><b>${esc(p.nombre)}</b></div>
        <div class="grande">${pct(v)}</div>
        ${barra(v, true)}
        <ul>${peores.map(r => `<li><div class="fila"><span>${esc(r.nombre)}</span><span>${pct(r[p.id])}</span></div>${barra(r[p.id])}</li>`).join("") || '<li style="color:var(--muted)">Sin datos</li>'}</ul>
      </div>`;
    }).join("");
  }

  /* ---------- Gráfico de líneas ---------- */
  function pintarLineas(rows) {
    const meses = [...new Set(rows.map(r => r.Fecha.slice(0, 7)))].sort();
    let entidades, pertenece, valor = r => r["% Global"];
    if (modoLineas === "Tienda") { entidades = [...new Set(datos.map(r => r.Tienda))].sort(); pertenece = (r, e) => r.Tienda === e; }
    else if (modoLineas === "Área") { entidades = CFG.AREAS.slice(); pertenece = (r, e) => r["Área"] === e; }
    else if (modoLineas === "S") { entidades = CFG.PILARES.map(p => p.id); pertenece = () => true; }
    else { entidades = ["Promedio general"]; pertenece = () => true; }

    const datasets = entidades.filter(e => rows.some(r => pertenece(r, e))).map(e => {
      const idx = entidades.indexOf(e), color = modoLineas === "General" ? "#1f2937" : (idx < SERIES.length ? SERIES[idx] : GRIS);
      const get = modoLineas === "S" ? (r => r["% " + e]) : valor;
      return {
        label: modoLineas === "S" ? NOMBRE_S[e] : e,
        data: meses.map(m => prom(rows.filter(r => r.Fecha.startsWith(m) && pertenece(r, e)).map(get))),
        borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6,
        pointBorderColor: "#fff", pointBorderWidth: 2, spanGaps: true, tension: 0.25
      };
    });
    datasets.push({ label: `Meta ${META} %`, data: meses.map(() => META), borderColor: "#d2132c", borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 0 });

    if (grafLineas) grafLineas.destroy();
    grafLineas = new Chart($("grafLineas"), {
      type: "line",
      data: { labels: meses.map(m => MESES[Number(m.slice(5)) - 1].slice(0, 3) + " " + m.slice(0, 4)), datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          y: { min: 0, max: 100, ticks: { callback: v => v + "%", stepSize: 20 }, grid: { color: "#eef0f3" }, border: { display: false } },
          x: { grid: { display: false } }
        },
        plugins: {
          legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, color: "#1f2937", padding: 14 } },
          tooltip: { backgroundColor: "#111827", padding: 10, cornerRadius: 8, callbacks: { label: c => ` ${c.dataset.label}: ${pct(c.parsed.y)}` } }
        }
      }
    });
  }

  /* ---------- Barras por área ---------- */
  function pintarAreas(rows) {
    const vals = CFG.AREAS.map(a => prom(rows.filter(r => r["Área"] === a).map(r => r["% Global"])));
    if (grafAreas) grafAreas.destroy();
    grafAreas = new Chart($("grafAreas"), {
      type: "bar",
      data: { labels: CFG.AREAS, datasets: [{ data: vals, backgroundColor: vals.map(colorNivel), borderRadius: 4, borderSkipped: "start", barPercentage: .6, categoryPercentage: .8 }] },
      options: {
        indexAxis: "y", responsive: true, maintainAspectRatio: false,
        scales: {
          x: { min: 0, max: 100, ticks: { callback: v => v + "%", stepSize: 20 }, grid: { color: "#eef0f3" }, border: { display: false } },
          y: { grid: { display: false }, ticks: { color: "#1f2937", font: { weight: 600 } } }
        },
        plugins: { legend: { display: false }, tooltip: { backgroundColor: "#111827", padding: 10, cornerRadius: 8, callbacks: { label: c => ` Promedio: ${pct(c.parsed.x)}` } } },
        onClick: (e, els) => { if (els.length) { const a = CFG.AREAS[els[0].index]; $("fArea").value = $("fArea").value === a ? "" : a; render(); } },
        onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; }
      },
      plugins: [{
        id: "meta", afterDraw(ch) {
          const x = ch.scales.x.getPixelForValue(META), { top, bottom } = ch.chartArea, c = ch.ctx;
          c.save(); c.strokeStyle = "#d2132c"; c.setLineDash([5, 4]); c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(x, top); c.lineTo(x, bottom); c.stroke(); c.restore();
        }
      }]
    });
  }

  /* ---------- Tablas ---------- */
  function pintarRanking(rank) {
    const porTienda = modoRanking === "tienda";
    $("tRanking").innerHTML = `
      <thead><tr><th>#</th><th>${porTienda ? "Tienda" : "Tienda · Área"}</th>${porTienda ? '<th class="num">Áreas</th>' : ""}<th>Última evaluación</th>
        ${CFG.PILARES.map(p => `<th class="num">${CORTO_S[p.id]}</th>`).join("")}<th class="num">Global</th><th>Avance a la meta</th></tr></thead>
      <tbody>${rank.map((r, i) => `<tr><td class="pos${i < 3 ? " top" : ""}">${i + 1}</td><td class="nombre">${esc(r.nombre)}</td>${porTienda ? `<td class="num">${r.n}</td>` : ""}<td>${r.fecha}</td>
        ${CFG.PILARES.map(p => celda(r[p.id])).join("")}${celda(r.global)}<td class="mini-barra">${barra(r.global, true)}</td></tr>`).join("") ||
        `<tr><td colspan="11" class="vacio">No hay evaluaciones en el período seleccionado.</td></tr>`}</tbody>`;
  }
  let limiteDetalle = 15;
  let listaDetalle = [];
  function pintarDetalle(rows) {
    const todos = rows.slice().sort((a, b) => b.Fecha.localeCompare(a.Fecha) || String(b["Fecha registro"] || "").localeCompare(String(a["Fecha registro"] || "")));
    listaDetalle = todos;
    const ord = todos.slice(0, limiteDetalle);
    $("verMas").hidden = todos.length <= limiteDetalle;
    $("verMas").querySelector("button").textContent = `Ver más (${todos.length - ord.length} restantes)`;
    $("tDetalle").innerHTML = `
      <thead><tr><th class="no-print"></th><th>Fecha</th><th>Tienda</th><th>Área</th><th>Evaluador</th>
        ${CFG.PILARES.map(p => `<th class="num">${CORTO_S[p.id]}</th>`).join("")}<th class="num">Global</th><th class="num">Fotos</th></tr></thead>
      <tbody>${ord.map(r => `<tr data-id="${esc(r.ID)}" tabindex="0"><td class="no-print"><button class="btn btn-ver" type="button">Ver</button></td><td>${r.Fecha}</td><td class="nombre">${esc(r.Tienda)}</td><td>${esc(r["Área"])}</td><td>${esc(r.Auditor)}</td>
        ${CFG.PILARES.map(p => celda(r["% " + p.id])).join("")}${celda(r["% Global"])}<td class="num">${totalFotos(r) || "--"}</td></tr>`).join("") ||
        `<tr><td colspan="12" class="vacio">Sin evaluaciones registradas.</td></tr>`}</tbody>`;
  }

  /* ---------- Detalle de una evaluación ---------- */
  // Extrae los id de Drive de la columna "Fotos Sx" (enlaces separados por salto de línea)
  function idsFotos(r, sid) {
    return String(r["Fotos " + sid] || "").split(/\s+/).map(u => {
      const m = u.match(/\/d\/([\w-]{10,})/) || u.match(/[?&]id=([\w-]{10,})/);
      return m ? m[1] : null;
    }).filter(Boolean);
  }
  function totalFotos(r) { return CFG.PILARES.reduce((n, p) => n + idsFotos(r, p.id).length, 0); }
  const nivelNota = v => v === null || v === undefined || v === "" ? "nd" : nivel(Number(v) / window.App5S.MAX * 100);

  let actual = -1;
  function abrirDetalle(id) {
    actual = listaDetalle.findIndex(r => String(r.ID) === String(id));
    if (actual < 0) return;
    pintarModal(listaDetalle[actual]);
    $("modal").hidden = false;
    document.body.classList.add("con-modal");
    $("modal").scrollTop = 0;
  }
  function cerrarDetalle() { $("modal").hidden = true; document.body.classList.remove("con-modal"); }
  function moverDetalle(paso) {
    const i = actual + paso;
    if (i < 0 || i >= listaDetalle.length) return;
    actual = i; pintarModal(listaDetalle[i]); $("modal").scrollTop = 0;
  }

  function pintarModal(r) {
    $("detTitulo").textContent = `${r.Tienda} · ${r["Área"]}`;
    const [y, m, d] = r.Fecha.split("-");
    $("detMeta").textContent = `${Number(d)} de ${MESES[Number(m) - 1]} de ${y} · Evaluador: ${r.Auditor || "--"}`;
    $("detAnterior").disabled = actual <= 0;
    $("detSiguiente").disabled = actual >= listaDetalle.length - 1;

    const resumen = `<div class="det-resumen">
      ${CFG.PILARES.map(p => `<div class="kpi"><div class="t">${p.nombre}</div><div class="v">${chip(r["% " + p.id])}</div></div>`).join("")}
      <div class="kpi"><div class="t">Global</div><div class="v">${chip(r["% Global"])}</div></div>
    </div>`;

    const pilares = CFG.PILARES.map(p => {
      const ids = idsFotos(r, p.id), obs = String(r["Obs " + p.id] || "").trim();
      return `<section class="det-s">
        <div class="det-s-cab">
          <div class="pilar-num">${CORTO_S[p.id]}</div>
          <h3>${esc(p.nombre.replace(/^\d+S\s*/, ""))}<small>${esc(p.lema)}</small></h3>
          ${chip(r["% " + p.id])}
        </div>
        ${p.preguntas.map(q => {
          const v = r[q.id];
          return `<div class="det-preg"><span>${esc(q.texto)}</span><span class="nota nv-${nivelNota(v)}">${v === "" || v === undefined || v === null ? "--" : v}</span></div>`;
        }).join("")}
        <div class="det-extra">
          <div><h4>Observaciones</h4><p class="det-obs${obs ? "" : " vacia"}">${obs ? esc(obs) : "Sin observaciones"}</p></div>
          <div><h4>Evidencias fotográficas (${ids.length})</h4>
            ${ids.length ? `<div class="det-fotos">${ids.map(id => `<button class="det-foto" data-foto="${id}"><span>Cargando…</span></button>`).join("")}</div>`
                         : '<p class="det-obs vacia">Sin fotos</p>'}
          </div>
        </div>
      </section>`;
    }).join("");

    const general = String(r["Observaciones generales"] || "").trim();
    $("detCuerpo").innerHTML = resumen + pilares + `<section class="det-s"><div class="det-s-cab"><h3>Observaciones generales</h3></div>
      <div class="det-extra" style="grid-template-columns:1fr"><p class="det-obs${general ? "" : " vacia"}">${general ? esc(general) : "Sin observaciones generales"}</p></div></section>`;
    $("detCuerpo").querySelectorAll("[data-foto]").forEach(cargarFoto);
  }

  // Primero intenta la miniatura pública de Drive; si no carga, la pide al servidor (Apps Script)
  const cacheFotos = {};
  function cargarFoto(btn) {
    const id = btn.dataset.foto;
    const poner = (src, nodo) => {
      const im = nodo || new Image();
      im.alt = "Evidencia fotográfica";
      if (!nodo) im.src = src;
      btn.replaceChildren(im); btn.dataset.src = src;
    };
    if (cacheFotos[id]) return poner(cacheFotos[id]);
    const img = new Image();
    img.onload = () => { cacheFotos[id] = img.src; poner(img.src, img); };
    img.onerror = async () => {
      try {
        if (!CFG.API_URL) throw new Error("sin servidor");
        const r = await fetch(CFG.API_URL + "?action=foto&id=" + encodeURIComponent(id));
        const j = await r.json();
        if (!j.ok) throw new Error(j.error);
        cacheFotos[id] = `data:${j.mime};base64,${j.data}`;
        poner(cacheFotos[id]);
      } catch (e) {
        btn.innerHTML = `<span>No se pudo cargar.<br><a href="https://drive.google.com/file/d/${id}/view" target="_blank" rel="noopener">Abrir en Drive</a></span>`;
      }
    };
    img.src = `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
  }

  function render() {
    const rows = filtrados();
    const rankT = ranking(rows, true);
    pintarResumen(rows, rankT);
    pintarKpis(rows, rankT);
    pintarPilares(rows, rankT);
    pintarLineas(rows);
    pintarAreas(rows);
    pintarRanking(modoRanking === "tienda" ? rankT : ranking(rows, false));
    pintarDetalle(rows);
  }

  /* ---------- Exportar ---------- */
  function exportarExcel() {
    if (typeof XLSX === "undefined") return aviso("No se pudo cargar el exportador de Excel.");
    const rows = filtrados();
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Evaluaciones");
    const rank = ranking(rows, modoRanking === "tienda").map((r, i) => {
      const o = { Puesto: i + 1, Nombre: r.nombre, "Última evaluación": r.fecha };
      CFG.PILARES.forEach(p => o["% " + p.nombre] = r[p.id]);
      o["% Global"] = r.global; return o;
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rank), "Ranking");
    XLSX.writeFile(wb, `Evaluaciones_5S_${hoyISO()}.xlsx`);
  }

  let tAviso;
  function aviso(txt) { const t = $("toast"); t.textContent = txt; t.classList.add("ver"); clearTimeout(tAviso); tAviso = setTimeout(() => t.classList.remove("ver"), 3800); }

  async function cargar() {
    $("btnRecargar").disabled = true;
    try {
      const r = await obtenerDatos();
      $("avisoDemo").hidden = !r.demo;
      datos = r.datos.map(normalizar).filter(x => x.Fecha);
      localStorage.setItem("app5s_cache_dashboard", JSON.stringify(datos));
      const d = new Date();
      $("actualizado").textContent = `Datos del ${d.getDate()} de ${MESES[d.getMonth()]} a las ${d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}`;
    } catch (e) {
      datos = JSON.parse(localStorage.getItem("app5s_cache_dashboard") || "[]");
      $("actualizado").textContent = "Sin conexión: últimos datos descargados";
    }
    $("btnRecargar").disabled = false;
    const tiendas = [...new Set(datos.map(r => r.Tienda))].sort((a, b) => a.localeCompare(b, "es"));
    const selT = $("fTienda").value, selA = $("fArea").value;
    $("fTienda").innerHTML = `<option value="">Todas las tiendas</option>` + tiendas.map(t => `<option>${esc(t)}</option>`).join("");
    $("fArea").innerHTML = `<option value="">Todas las áreas</option>` + CFG.AREAS.map(a => `<option>${esc(a)}</option>`).join("");
    $("fTienda").value = selT; $("fArea").value = selA;
    render();
  }

  function segmentado(id, alCambiar) {
    $(id).addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      $(id).querySelectorAll("button").forEach(x => x.classList.toggle("activo", x === b));
      alCambiar(b.dataset.v); render();
    });
  }

  $("marca").textContent = CFG.NOMBRE_PROGRAMA;
  $("leyenda").innerHTML = `<span><i class="nv-rojo"></i>Menos de ${CFG.SEMAFORO.ROJO_HASTA} %</span><span><i class="nv-amarillo"></i>${CFG.SEMAFORO.ROJO_HASTA} % a ${META - 1} %</span><span><i class="nv-verde"></i>${META} % o más</span>`;
  ["fTienda", "fArea", "fDesde", "fHasta"].forEach(id => $(id).addEventListener("change", render));
  segmentado("segLineas", v => modoLineas = v);
  segmentado("segRanking", v => modoRanking = v);
  $("btnReset").addEventListener("click", () => { ["fTienda", "fArea", "fDesde", "fHasta"].forEach(id => $(id).value = ""); render(); });
  $("btnRecargar").addEventListener("click", cargar);
  $("verMas").querySelector("button").addEventListener("click", () => { limiteDetalle += 30; pintarDetalle(filtrados()); });
  window.addEventListener("beforeprint", () => { limiteDetalle = 100000; pintarDetalle(filtrados()); });
  $("btnExcel").addEventListener("click", exportarExcel);
  $("btnPdf").addEventListener("click", () => window.print());
  $("tDetalle").addEventListener("click", e => { const tr = e.target.closest("tr[data-id]"); if (tr) abrirDetalle(tr.dataset.id); });
  $("tDetalle").addEventListener("keydown", e => { const tr = e.target.closest("tr[data-id]"); if (tr && e.key === "Enter") abrirDetalle(tr.dataset.id); });
  $("modal").addEventListener("click", e => {
    if (e.target.closest("[data-cerrar]")) return cerrarDetalle();
    const f = e.target.closest(".det-foto");
    if (f && f.dataset.src) { $("lightbox").querySelector("img").src = f.dataset.src; $("lightbox").hidden = false; }
  });
  $("lightbox").addEventListener("click", () => $("lightbox").hidden = true);
  $("detAnterior").addEventListener("click", () => moverDetalle(-1));
  $("detSiguiente").addEventListener("click", () => moverDetalle(1));
  $("detPdf").addEventListener("click", () => window.print());
  document.addEventListener("keydown", e => {
    if ($("modal").hidden) return;
    if (e.key === "Escape") { if (!$("lightbox").hidden) $("lightbox").hidden = true; else cerrarDetalle(); }
    if (e.key === "ArrowLeft") moverDetalle(-1);
    if (e.key === "ArrowRight") moverDetalle(1);
  });
  cargar();
  setInterval(() => { if (navigator.onLine && !document.hidden) cargar(); }, 5 * 60 * 1000);
})();
