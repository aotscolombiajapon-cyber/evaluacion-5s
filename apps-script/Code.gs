/**
 * BACKEND DEL APLICATIVO 5S (Google Apps Script)
 * Guarda cada evaluación en la hoja "Evaluaciones" y las fotos en Google Drive.
 * Escrito en sintaxis clásica para que funcione con cualquier motor de Apps Script.
 * Instrucciones de instalación en el README.md del repositorio.
 */
var HOJA_EVAL = "Evaluaciones";
var CARPETA_FOTOS = "Evidencias 5S";     // carpeta en Mi unidad (se crea sola)
var COMPARTIR_FOTOS = true;              // fotos visibles para quien tenga el enlace

/** Ejecute esta función UNA VEZ desde el editor para crear la hoja y dar permisos. */
function configurar() {
  var ss = SpreadsheetApp.getActive();
  if (!ss.getSheetByName(HOJA_EVAL)) ss.insertSheet(HOJA_EVAL);
  carpetaFotos_();
  Logger.log("Configuración lista. Ahora implemente el proyecto como aplicación web.");
}

function doGet(e) {
  var accion = (e && e.parameter && e.parameter.action) || "datos";
  try {
    if (accion === "tiendas") return json_({ ok: true, tiendas: leerTiendas_() });
    if (accion === "datos") return json_({ ok: true, datos: leerEvaluaciones_() });
    if (accion === "foto") return json_(leerFoto_(e.parameter.id));
    return json_({ ok: false, error: "Acción no reconocida" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var body = JSON.parse(e.postData.contents);
    if (body.action === "guardar") return json_(guardar_(body.evaluacion));
    return json_({ ok: false, error: "Acción no reconocida" });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function guardar_(ev) {
  var ss = SpreadsheetApp.getActive();
  var hoja = ss.getSheetByName(HOJA_EVAL) || ss.insertSheet(HOJA_EVAL);
  var fila = ev.fila;

  // Evita duplicados si el celular reintenta el envío
  if (hoja.getLastRow() > 1) {
    var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(fila.ID)) return { ok: true, duplicado: true };
    }
  }

  // Si la tienda ya existe escrita de otra forma (mayúsculas, tildes, espacios), usa el nombre registrado
  var k = claveTienda_(fila.Tienda), existentes = leerTiendas_(), existente = null;
  for (var t = 0; t < existentes.length; t++) {
    if (claveTienda_(existentes[t]) === k) { existente = existentes[t]; break; }
  }
  fila.Tienda = existente || String(fila.Tienda || "").replace(/\s+/g, " ").trim();

  // Fotos a Drive: una subcarpeta por tienda
  var fotos = ev.fotos || {};
  for (var sid in fotos) {
    if (!fotos.hasOwnProperty(sid)) continue;
    var lista = fotos[sid] || [];
    if (!lista.length) { fila["Fotos " + sid] = ""; continue; }
    var carpeta = subcarpeta_(carpetaFotos_(), fila.Tienda || "Sin tienda");
    var enlaces = [];
    for (var n = 0; n < lista.length; n++) {
      var b64 = String(lista[n]).split(",")[1];
      var nombre = [fila.Fecha, fila.Tienda, fila["Área"], sid, n + 1].join("_").replace(/[\\\/:*?"<>|]/g, "-") + ".jpg";
      var archivo = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(b64), "image/jpeg", nombre));
      if (COMPARTIR_FOTOS) {
        try { archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (x) {}
      }
      enlaces.push(archivo.getUrl());
    }
    fila["Fotos " + sid] = enlaces.join("\n");
  }

  // Encabezados: se agregan columnas nuevas automáticamente si cambian las preguntas
  var encabezados = hoja.getLastRow() ? hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0] : [];
  var nuevas = [];
  for (var key in fila) {
    if (fila.hasOwnProperty(key) && encabezados.indexOf(key) < 0) nuevas.push(key);
  }
  if (nuevas.length) {
    encabezados = encabezados.concat(nuevas);
    hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados]).setFontWeight("bold").setBackground("#fbe3d6");
    hoja.setFrozenRows(1);
  }

  var valores = [];
  for (var c = 0; c < encabezados.length; c++) {
    var h = encabezados[c], v = fila[h];
    if (h === "Fecha" && v) {
      var p = String(v).split("-");
      v = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    } else if (v === undefined || v === null) {
      v = "";
    } else if (typeof v === "string" && /^[=+\-@]/.test(v)) {
      v = "'" + v;   // evita que un texto se lea como fórmula
    }
    valores.push(v);
  }
  hoja.appendRow(valores);
  return { ok: true };
}

function leerEvaluaciones_() {
  var hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_EVAL);
  if (!hoja || hoja.getLastRow() < 2) return [];
  var v = hoja.getDataRange().getValues();
  var enc = v.shift();
  var tz = Session.getScriptTimeZone();
  var salida = [];
  for (var r = 0; r < v.length; r++) {
    if (v[r][0] === "") continue;
    var o = {};
    for (var i = 0; i < enc.length; i++) {
      var h = String(enc[i]);
      var x = v[r][i];
      if (x instanceof Date) x = Utilities.formatDate(x, tz, h === "Fecha" ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH:mm:ss");
      o[h] = x;
    }
    salida.push(o);
  }
  return salida;
}

/** Devuelve una foto de evidencia (solo si está dentro de la carpeta "Evidencias 5S") */
function leerFoto_(id) {
  if (!id) return { ok: false, error: "Falta el id" };
  var archivo = DriveApp.getFileById(id);
  var raiz = carpetaFotos_().getId(), permitido = false;
  var padres = archivo.getParents();
  while (padres.hasNext() && !permitido) {
    var p = padres.next();
    if (p.getId() === raiz) { permitido = true; break; }
    var abuelos = p.getParents();
    while (abuelos.hasNext()) { if (abuelos.next().getId() === raiz) { permitido = true; break; } }
  }
  if (!permitido) return { ok: false, error: "Archivo no autorizado" };
  var blob = archivo.getBlob();
  return { ok: true, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/** Tiendas que ya tienen evaluaciones registradas (sin repetir) */
function leerTiendas_() {
  var hoja = SpreadsheetApp.getActive().getSheetByName(HOJA_EVAL);
  if (!hoja || hoja.getLastRow() < 2) return [];
  var enc = hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0];
  var col = enc.indexOf("Tienda") + 1;
  if (!col) return [];
  var vals = hoja.getRange(2, col, hoja.getLastRow() - 1, 1).getValues();
  var vistas = {}, lista = [];
  for (var i = 0; i < vals.length; i++) {
    var t = String(vals[i][0]).trim(), k = claveTienda_(t);
    if (k && !vistas[k]) { vistas[k] = true; lista.push(t); }
  }
  return lista.sort();
}

function claveTienda_(t) {
  var s = String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
  var de = "áàäâéèëêíìïîóòöôúùüûñ", a = "aaaaeeeeiiiioooouuuun";
  var out = "";
  for (var i = 0; i < s.length; i++) {
    var j = de.indexOf(s.charAt(i));
    out += j >= 0 ? a.charAt(j) : s.charAt(i);
  }
  return out;
}

function carpetaFotos_() {
  var it = DriveApp.getFoldersByName(CARPETA_FOTOS);
  return it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA_FOTOS);
}
function subcarpeta_(padre, nombre) {
  var it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
