/* Formulario de evaluación 5S */
(function () {
  const { CFG, calcular, nivel, uuid, hoyISO, cola, sincronizar, obtenerTiendas, recordarTienda, nombreTienda, modoDemo } = window.App5S;
  const $ = id => document.getElementById(id);
  const CLAVE_BORRADOR = "app5s_borrador";
  const CLAVE_AUDITOR = "app5s_auditor";

  let tiendas = [];
  let respuestas = {};            // { S1P1: 3, ... }
  let fotos = {};                 // { S1: [dataURL, ...] }
  let observaciones = {};         // { S1: "texto" }

  /* ---------- Construcción ---------- */
  const ICONO_FOTO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

  function construirPilares() {
    const cont = $("pilares");
    cont.innerHTML = "";
    $("pasos").innerHTML = CFG.PILARES.map(p => `
      <a class="paso" href="#pilar-${p.id}">
        <div class="fila"><span class="n">${p.id.replace("S", "")}S</span><span class="chip nv-nd" id="paso-${p.id}">--</span></div>
        <div class="nom">${p.nombre.replace(/^\d+S\s*/, "")}</div>
        <div class="barra"><i id="pasoBar-${p.id}"></i></div>
      </a>`).join("");
    let nPreg = 0;
    CFG.PILARES.forEach(p => {
      fotos[p.id] = fotos[p.id] || [];
      const sec = document.createElement("section");
      sec.className = "panel pilar";
      sec.id = "pilar-" + p.id;
      sec.innerHTML = `
        <div class="pilar-cab">
          <div class="pilar-num">${p.id.replace("S", "")}S</div>
          <div class="pilar-tit">
            <h2>${p.nombre.replace(/^\d+S\s*/, "")}<small>${p.jp}</small></h2>
            <div class="lema">${p.lema}</div>
          </div>
          <div class="pilar-pct"><span class="chip grande nv-nd" id="pct-${p.id}">--</span><small id="cnt-${p.id}">0 de ${p.preguntas.length}</small></div>
        </div>
        ${p.preguntas.map(q => `
          <div class="pregunta" id="q-${q.id}">
            <span class="num">${++nPreg}</span>
            <p>${q.texto}</p>
            <div class="escala" data-q="${q.id}" role="group" aria-label="Calificación">
              ${CFG.ESCALA.map(v => `<button type="button" data-v="${v}">${v}</button>`).join("")}
            </div>
          </div>`).join("")}
        <div class="pilar-extra">
          <div>
            <h4>Evidencias fotográficas <span>(máximo ${CFG.MAX_FOTOS_POR_S})</span></h4>
            <div class="fotos" id="fotos-${p.id}"></div>
          </div>
          <div>
            <h4>Observaciones de la ${p.id.replace("S", "")}S</h4>
            <textarea data-obs="${p.id}" placeholder="Hallazgos, oportunidades de mejora, responsables"></textarea>
          </div>
        </div>`;
      cont.appendChild(sec);
      pintarFotos(p.id);
    });
    $("totalPreg").textContent = nPreg;
  }

  function enlazarEventos() {
    const cont = $("pilares");
    cont.addEventListener("click", e => {
      const b = e.target.closest(".escala button");
      if (!b) return;
      const q = b.parentElement.dataset.q;
      respuestas[q] = Number(b.dataset.v);
      b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("sel", x === b));
      $("q-" + q).classList.remove("falta");
      actualizarPuntajes(); guardarBorrador();
    });
    cont.addEventListener("input", e => {
      if (e.target.dataset.obs) { observaciones[e.target.dataset.obs] = e.target.value; guardarBorrador(); }
    });
  }

  function pintarFotos(sid) {
    const cont = $("fotos-" + sid);
    cont.innerHTML = fotos[sid].map((src, i) =>
      `<div class="foto"><img src="${src}" alt="Evidencia ${i + 1}"><button type="button" data-s="${sid}" data-i="${i}" aria-label="Quitar foto">×</button></div>`
    ).join("");
    if (fotos[sid].length < CFG.MAX_FOTOS_POR_S) {
      const lab = document.createElement("label");
      lab.className = "agregar-foto";
      lab.innerHTML = `<span>${ICONO_FOTO}Agregar</span><input type="file" accept="image/*" multiple>`;
      lab.querySelector("input").addEventListener("change", async e => {
        const archivos = Array.from(e.target.files).slice(0, CFG.MAX_FOTOS_POR_S - fotos[sid].length);
        for (const f of archivos) fotos[sid].push(await comprimir(f));
        pintarFotos(sid);
      });
      cont.appendChild(lab);
    }
    cont.querySelectorAll(".foto button").forEach(b => b.addEventListener("click", () => {
      fotos[b.dataset.s].splice(Number(b.dataset.i), 1); pintarFotos(b.dataset.s);
    }));
  }

  // Reduce la foto a 1280 px y calidad 0.7 para que suba rápido
  function comprimir(archivo) {
    return new Promise((ok, err) => {
      const img = new Image();
      const url = URL.createObjectURL(archivo);
      img.onload = () => {
        const max = 1024, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.65));
      };
      img.onerror = err;
      img.src = url;
    });
  }

  function actualizarPuntajes() {
    const r = calcular(respuestas);
    let resp = 0;
    CFG.PILARES.forEach(p => {
      const n = p.preguntas.filter(q => respuestas[q.id] !== undefined).length;
      resp += n;
      const v = r.porS[p.id];
      pintarChip($("pct-" + p.id), v); pintarChip($("paso-" + p.id), v);
      $("cnt-" + p.id).textContent = `${n} de ${p.preguntas.length}`;
      pintarBarra($("pasoBar-" + p.id), v);
    });
    const total = Number($("totalPreg").textContent);
    $("respondidas").textContent = resp;
    $("barraProg").style.width = (resp / total * 100) + "%";
    $("barraProg").style.background = resp === total ? "var(--ok)" : "var(--titulo)";
    // Anillo: muestra el parcial mientras se llena
    const parcial = Object.values(r.porS).filter(x => x !== null);
    const g = r.global !== null ? r.global : (parcial.length ? window.App5S.redondear(parcial.reduce((a, b) => a + b, 0) / parcial.length) : null);
    $("global").textContent = g === null ? "--" : Math.round(g) + "%";
    pintarChip($("globalBarra"), g);
    $("anillo").style.setProperty("--p", g || 0);
    $("anillo").style.setProperty("--c", g === null ? "var(--linea)" : colorNivel(g));
    return r;
  }
  function colorNivel(v) { return { rojo: "var(--bad)", amarillo: "#e09a12", verde: "var(--ok)" }[nivel(v)] || "var(--linea)"; }
  function pintarBarra(el, v) { el.style.width = (v || 0) + "%"; el.className = v === null ? "" : "f-" + nivel(v); }
  function pintarChip(el, v) {
    el.textContent = v === null ? "--" : Math.round(v) + "%";
    el.className = el.className.replace(/\s*nv-\w+/g, "") + " nv-" + nivel(v);
  }

  /* ---------- Borrador ---------- */
  function guardarBorrador() {
    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({
      respuestas, observaciones, tienda: $("tienda").value, area: $("area").value,
      fecha: $("fecha").value, obsGeneral: $("obsGeneral").value
    }));
  }
  function restaurarBorrador() {
    const b = JSON.parse(localStorage.getItem(CLAVE_BORRADOR) || "null");
    if (!b) return;
    respuestas = b.respuestas || {}; observaciones = b.observaciones || {};
    if (b.tienda) $("tienda").value = b.tienda;
    if (b.area) $("area").value = b.area;
    if (b.fecha) $("fecha").value = b.fecha;
    $("obsGeneral").value = b.obsGeneral || "";
    Object.entries(respuestas).forEach(([q, v]) => {
      document.querySelectorAll(`.escala[data-q="${q}"] button`).forEach(x => x.classList.toggle("sel", Number(x.dataset.v) === v));
    });
    document.querySelectorAll("textarea[data-obs]").forEach(t => t.value = observaciones[t.dataset.obs] || "");
  }

  function limpiar() {
    respuestas = {}; observaciones = {}; fotos = {};
    localStorage.removeItem(CLAVE_BORRADOR);
    $("obsGeneral").value = ""; $("fecha").value = hoyISO();
    construirPilares(); actualizarPuntajes();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- Envío ---------- */
  async function guardar() {
    const tienda = nombreTienda($("tienda").value, tiendas), area = $("area").value, auditor = $("auditor").value.trim(), fecha = $("fecha").value;
    if (!tienda || !area || !auditor || !fecha) return aviso("Complete tienda, área, evaluador y fecha.");
    const faltan = [];
    CFG.PILARES.forEach(p => p.preguntas.forEach(q => { if (respuestas[q.id] === undefined) faltan.push(q.id); }));
    if (faltan.length) {
      faltan.forEach(id => $("q-" + id).classList.add("falta"));
      $("q-" + faltan[0]).scrollIntoView({ behavior: "smooth", block: "center" });
      return aviso(`Faltan ${faltan.length} pregunta(s) por calificar.`);
    }
    localStorage.setItem(CLAVE_AUDITOR, auditor);
    recordarTienda(tienda);
    const r = calcular(respuestas);
    const id = uuid();
    const fila = { ID: id, "Fecha registro": new Date().toISOString(), Fecha: fecha, Tienda: tienda, "Área": area, Auditor: auditor };
    CFG.PILARES.forEach(p => p.preguntas.forEach(q => fila[q.id] = respuestas[q.id]));
    CFG.PILARES.forEach(p => fila["% " + p.id] = r.porS[p.id]);
    fila["% Global"] = r.global;
    CFG.PILARES.forEach(p => fila["Obs " + p.id] = observaciones[p.id] || "");
    fila["Observaciones generales"] = $("obsGeneral").value;

    await cola.agregar({ id, fila, fotos });
    $("btnEnviar").disabled = true;
    const res = await sincronizar();
    $("btnEnviar").disabled = false;
    await actualizarPendientes();
    await cargarTiendas();
    limpiar();
    if (res.pendientes === 0) aviso(modoDemo() ? "Evaluación guardada en este dispositivo." : "Evaluación enviada y consolidada.");
    else if (navigator.onLine) aviso("La evaluación quedó guardada en el celular, pero no se pudo enviar: " + (res.error || "error desconocido") + ". Se reintentará sola.");
    else aviso("Sin conexión: la evaluación quedó guardada y se enviará automáticamente.");
  }

  async function cargarTiendas() {
    tiendas = await obtenerTiendas();
    $("listaTiendas").innerHTML = tiendas.map(t => `<option value="${t.replace(/"/g, "&quot;")}"></option>`).join("");
  }

  async function actualizarPendientes() {
    const n = await cola.contar();
    $("pendientes").textContent = n;
    $("pendientes").classList.toggle("cero", n === 0);
  }

  function estadoRed() {
    const on = navigator.onLine;
    $("red").textContent = on ? "En línea" : "Sin conexión: se guardará en el dispositivo";
    $("red").classList.toggle("offline", !on);
  }

  let tAviso;
  function aviso(txt) {
    const t = $("toast"); t.textContent = txt; t.classList.add("ver");
    clearTimeout(tAviso); tAviso = setTimeout(() => t.classList.remove("ver"), Math.max(3800, txt.length * 70));
  }

  /* ---------- Inicio ---------- */
  async function iniciar() {
    $("marca").textContent = CFG.NOMBRE_PROGRAMA;
    $("avisoDemo").hidden = !modoDemo();
    await cargarTiendas();
    $("area").innerHTML = `<option value="">Seleccione...</option>` + CFG.AREAS.map(a => `<option>${a}</option>`).join("");
    $("fecha").value = hoyISO();
    $("auditor").value = localStorage.getItem(CLAVE_AUDITOR) || "";
    construirPilares();
    enlazarEventos();
    restaurarBorrador();
    actualizarPuntajes();
    ["tienda", "area", "fecha", "obsGeneral"].forEach(id => $(id).addEventListener("input", guardarBorrador));
    $("btnEnviar").addEventListener("click", guardar);
    $("btnPdf").addEventListener("click", () => window.print());
    $("btnLimpiar").addEventListener("click", () => { if (confirm("¿Borrar todo lo diligenciado en este formulario?")) limpiar(); });
    $("btnSync").addEventListener("click", async () => {
      const r = await sincronizar(); await actualizarPendientes();
      if (r.pendientes) aviso(`${r.enviados ? `Se enviaron ${r.enviados}. ` : ""}Quedan ${r.pendientes} sin enviar. Motivo: ${r.error || "desconocido"}`);
      else aviso(r.enviados ? `Se enviaron ${r.enviados} evaluación(es).` : "No hay evaluaciones pendientes.");
    });
    window.addEventListener("online", async () => { estadoRed(); const r = await sincronizar(); await actualizarPendientes(); if (r.enviados) aviso(`Se enviaron ${r.enviados} evaluación(es) pendientes.`); });
    window.addEventListener("offline", estadoRed);
    estadoRed();
    await sincronizar();
    actualizarPendientes();
    setInterval(async () => {
      if (navigator.onLine && (await cola.contar())) { const r = await sincronizar(); await actualizarPendientes(); if (r.enviados) aviso(`Se enviaron ${r.enviados} evaluación(es) pendientes.`); }
    }, 2 * 60 * 1000);
  }
  iniciar();
})();
