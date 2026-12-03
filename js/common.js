/* Funciones compartidas: cálculo, semáforo, cola sin conexión y API */
(function () {
  const CFG = window.APP_CONFIG;
  const MAX = Math.max.apply(null, CFG.ESCALA);
  const CLAVE_TIENDAS = "app5s_tiendas";
  const CLAVE_LOCAL = "app5s_evaluaciones_locales";

  /* ---------- Cálculo ---------- */
  // % por S = suma de puntos / (preguntas x 4) x 100
  // % global = promedio de las 5 S (cada S pesa igual)
  function calcular(respuestas) {
    const porS = {};
    let suma = 0, completos = 0;
    CFG.PILARES.forEach(p => {
      let pts = 0, n = 0;
      p.preguntas.forEach(q => {
        const v = respuestas[q.id];
        if (v !== undefined && v !== null && v !== "") { pts += Number(v); n++; }
      });
      porS[p.id] = n ? redondear(pts / (n * MAX) * 100) : null;
      if (n === p.preguntas.length) { suma += porS[p.id]; completos++; }
    });
    const global = completos === CFG.PILARES.length ? redondear(suma / completos) : null;
    return { porS, global };
  }
  function redondear(x) { return Math.round(x * 10) / 10; }

  function nivel(pct) {
    if (pct === null || pct === undefined || isNaN(pct)) return "nd";
    if (pct < CFG.SEMAFORO.ROJO_HASTA) return "rojo";
    if (pct < CFG.SEMAFORO.VERDE_DESDE) return "amarillo";
    return "verde";
  }

  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function hoyISO() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  /* ---------- Cola sin conexión (IndexedDB) ---------- */
  function abrirDB() {
    return new Promise((ok, err) => {
      const r = indexedDB.open("app5s", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pendientes", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => err(r.error);
    });
  }
  async function tx(modo, fn) {
    const db = await abrirDB();
    return new Promise((ok, err) => {
      const t = db.transaction("pendientes", modo);
      const st = t.objectStore("pendientes");
      const res = fn(st);
      t.oncomplete = () => ok(res && res.result !== undefined ? res.result : res);
      t.onerror = () => err(t.error);
    });
  }
  const cola = {
    agregar: ev => tx("readwrite", st => st.put(ev)),
    todos: () => tx("readonly", st => st.getAll()),
    quitar: id => tx("readwrite", st => st.delete(id)),
    async contar() { return (await cola.todos()).length; }
  };

  /* ---------- API (Google Apps Script) ---------- */
  const modoDemo = () => !CFG.API_URL;

  async function enviar(ev) {
    if (modoDemo()) {
      const locales = JSON.parse(localStorage.getItem(CLAVE_LOCAL) || "[]");
      const resumen = Object.assign({}, ev.fila);
      if (!locales.some(x => x.ID === resumen.ID)) locales.push(resumen);
      localStorage.setItem(CLAVE_LOCAL, JSON.stringify(locales));
      return { ok: true, demo: true };
    }
    const r = await fetch(CFG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "guardar", evaluacion: ev })
    });
    if (!r.ok) throw new Error("El servidor respondió con error " + r.status);
    const texto = await r.text();
    let j;
    try { j = JSON.parse(texto); }
    catch (e) { throw new Error("El servidor no respondió como se esperaba. Revise la URL de Apps Script en config.js"); }
    if (!j.ok) throw new Error(j.error || "Error del servidor");
    return j;
  }

  let sincronizando = false;
  async function sincronizar() {
    if (sincronizando) return { enviados: 0, pendientes: await cola.contar() };
    sincronizando = true;
    let enviados = 0, error = null;
    try {
      if (!navigator.onLine && !modoDemo()) return { enviados, pendientes: await cola.contar(), error: "Sin conexión" };
      // Un envío que falla no bloquea a los demás: se intenta cada evaluación por separado
      for (const ev of await cola.todos()) {
        try { await enviar(ev); await cola.quitar(ev.id); enviados++; }
        catch (e) {
          error = (e && e.message) || String(e);
          if (/Failed to fetch|Load failed|NetworkError/i.test(error)) error = "No hubo respuesta del servidor (conexión débil o fotos muy pesadas). Se reintentará.";
          console.warn("No se pudo enviar", ev.id, e);
          try { await cola.agregar(Object.assign({}, ev, { error, intentos: (ev.intentos || 0) + 1, ultimoIntento: new Date().toISOString() })); } catch (x) {}
        }
      }
    } finally { sincronizando = false; }
    if (error) localStorage.setItem("app5s_ultimo_error", error); else localStorage.removeItem("app5s_ultimo_error");
    return { enviados, pendientes: await cola.contar(), error };
  }

  // Tiendas ya registradas (del Sheets y de este dispositivo) para sugerirlas
  async function obtenerTiendas() {
    let lista = JSON.parse(localStorage.getItem(CLAVE_TIENDAS) || "[]");
    if (!modoDemo() && navigator.onLine) {
      try {
        const r = await fetch(CFG.API_URL + "?action=tiendas");
        const j = await r.json();
        if (j.ok && Array.isArray(j.tiendas)) lista = j.tiendas;
      } catch (e) { console.warn(e); }
    }
    if (modoDemo()) JSON.parse(localStorage.getItem(CLAVE_LOCAL) || "[]").forEach(f => lista.push(f.Tienda));
    lista = unirTiendas(lista);
    localStorage.setItem(CLAVE_TIENDAS, JSON.stringify(lista));
    return lista;
  }
  function recordarTienda(nombre) {
    const lista = unirTiendas(JSON.parse(localStorage.getItem(CLAVE_TIENDAS) || "[]").concat([nombre]));
    localStorage.setItem(CLAVE_TIENDAS, JSON.stringify(lista));
  }
  // Compara sin importar mayúsculas, tildes ni espacios dobles
  function claveTienda(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase(); }
  function unirTiendas(lista) {
    const m = {};
    lista.forEach(t => { const k = claveTienda(t); if (k && !m[k]) m[k] = String(t).replace(/\s+/g, " ").trim(); });
    return Object.values(m).sort((a, b) => a.localeCompare(b, "es"));
  }
  // Si lo escrito coincide con una tienda existente, usa el nombre ya registrado
  function nombreTienda(escrito, lista) {
    const k = claveTienda(escrito);
    return lista.find(t => claveTienda(t) === k) || String(escrito).replace(/\s+/g, " ").trim();
  }

  async function obtenerDatos() {
    if (modoDemo()) {
      const locales = JSON.parse(localStorage.getItem(CLAVE_LOCAL) || "[]");
      return { demo: true, datos: locales };
    }
    const r = await fetch(CFG.API_URL + "?action=datos");
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "Error del servidor");
    return { demo: false, datos: j.datos };
  }

  window.App5S = { CFG, MAX, calcular, nivel, uuid, hoyISO, cola, enviar, sincronizar, obtenerTiendas, recordarTienda, nombreTienda, obtenerDatos, modoDemo, redondear };

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
