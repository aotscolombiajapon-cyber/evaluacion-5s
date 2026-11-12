/**
 * BACKEND DEL APLICATIVO 5S (Google Apps Script)
 * Guarda cada evaluación en la hoja "Evaluaciones" y las fotos en Google Drive.
 * Instrucciones de instalación en el README.md del repositorio.
 */
const HOJA_EVAL = "Evaluaciones";
const CARPETA_FOTOS = "Evidencias 5S";     // carpeta en Mi unidad (se crea sola)
const COMPARTIR_FOTOS = true;              // fotos visibles para quien tenga el enlace

/** Ejecute esta función UNA VEZ desde el editor para crear las hojas y dar permisos. */
function configurar() {
  const ss = SpreadsheetApp.getActive();
  let e = ss.getSheetByName(HOJA_EVAL);
  if (!e) e = ss.insertSheet(HOJA_EVAL);
  carpetaFotos_();
  SpreadsheetApp.getUi().alert("Listo. Ahora implemente el proyecto como aplicación web.");
}

function doGet(e) {
  const accion = (e && e.parameter && e.parameter.action) || "datos";
  try {
    if (accion === "tiendas") return json_({ ok: true, tiendas: leerTiendas_() });
    if (accion === "datos") return json_({ ok: true, datos: leerEvaluaciones_() });
    return json_({ ok: false, error: "Acción no reconocida" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.action === "guardar") return json_(guardar_(body.evaluacion));
    return json_({ ok: false, error: "Acción no reconocida" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function guardar_(ev) {
  const hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_EVAL) || SpreadsheetApp.getActive().insertSheet(HOJA_EVAL);
  const fila = ev.fila;

  // Si la tienda ya existe escrita de otra forma (mayúsculas, tildes, espacios), usa el nombre registrado
  const k = claveTienda_(fila.Tienda);
  const existente = leerTiendas_().filter(t => claveTienda_(t) === k)[0];
  fila.Tienda = existente || String(fila.Tienda || "").replace(/\s+/g, " ").trim();

  // Evita duplicados si el celular reintenta el envío
  if (hoja.getLastRow() > 1) {
    const ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues().map(r => String(r[0]));
    if (ids.indexOf(String(fila.ID)) >= 0) return { ok: true, duplicado: true };
  }

  // Fotos a Drive: una subcarpeta por tienda
  const fotos = ev.fotos || {};
  Object.keys(fotos).forEach(sid => {
    const lista = fotos[sid] || [];
    if (!lista.length) { fila["Fotos " + sid] = ""; return; }
    const carpeta = subcarpeta_(carpetaFotos_(), fila.Tienda || "Sin tienda");
    const enlaces = lista.map((dataUrl, i) => {
      const b64 = dataUrl.split(",")[1];
      const nombre = [fila.Fecha, fila.Tienda, fila["Área"], sid, i + 1].join("_").replace(/[\\/:*?"<>|]/g, "-") + ".jpg";
      const archivo = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), "image/jpeg", nombre));
      if (COMPARTIR_FOTOS) {
        try { archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (x) {}
      }
      return archivo.getUrl();
    });
    fila["Fotos " + sid] = enlaces.join("\n");
  });

  // Encabezados: se agregan columnas nuevas automáticamente si cambian las preguntas
  let encabezados = hoja.getLastRow() ? hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0] : [];
  const nuevas = Object.keys(fila).filter(k => encabezados.indexOf(k) < 0);
  if (nuevas.length) {
    encabezados = encabezados.concat(nuevas);
    hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados]).setFontWeight("bold").setBackground("#fbe3d6");
    hoja.setFrozenRows(1);
  }

  const valores = encabezados.map(h => {
    const v = fila[h];
    if (h === "Fecha" && v) { const p = String(v).split("-"); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); }
    if (v === undefined || v === null) return "";
    if (typeof v === "string" && /^[=+\-@]/.test(v)) return "'" + v;   // evita que un texto se lea como fórmula
    return v;
  });
  hoja.appendRow(valores);
  return { ok: true };
}

function leerEvaluaciones_() {
  const hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_EVAL);
  if (!hoja || hoja.getLastRow() < 2) return [];
  const v = hoja.getDataRange().getValues();
  const enc = v.shift();
  const tz = Session.getScriptTimeZone();
  // Para el dashboard no se envían las columnas de fotos ni observaciones largas
  const omitir = h => /^Fotos /.test(h);
  return v.filter(r => r[0] !== "").map(r => {
    const o = {};
    enc.forEach((h, i) => {
      if (omitir(h)) return;
      let x = r[i];
      if (x instanceof Date) x = Utilities.formatDate(x, tz, h === "Fecha" ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ss");
      o[h] = x;
    });
    return o;
  });
}

/** Tiendas que ya tienen evaluaciones registradas (sin repetir) */
function leerTiendas_() {
  const hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_EVAL);
  if (!hoja || hoja.getLastRow() < 2) return [];
  const enc = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
  const col = enc.indexOf("Tienda") + 1;
  if (!col) return [];
  const vistas = {};
  hoja.getRange(2, col, hoja.getLastRow() - 1, 1).getValues().forEach(r => {
    const t = String(r[0]).trim(), k = claveTienda_(t);
    if (k && !vistas[k]) vistas[k] = t;
  });
  return Object.keys(vistas).map(k => vistas[k]).sort();
}
function claveTienda_(t) {
  return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}

function carpetaFotos_() {
  const it = DriveApp.getFoldersByName(CARPETA_FOTOS);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA_FOTOS);
}
function subcarpeta_(padre, nombre) {
  const it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
