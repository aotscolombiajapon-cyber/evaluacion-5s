# Aplicativo de Evaluación 5S

Formulario web para que diferentes personas evalúen las 5S de cada tienda y área, desde el celular o el computador, con o sin internet. Todas las evaluaciones se consolidan en un Google Sheets, las fotos en Google Drive, y un dashboard muestra la evolución y el ranking.

## Qué incluye

| Página | Función |
|---|---|
| `index.html` | Formulario: tienda, área, evaluador, fecha, 17 preguntas (escala 0 a 4), fotos y observaciones por cada S, observaciones generales, semáforo en vivo, PDF |
| `dashboard.html` | Filtros, indicadores, gráfico de líneas mensual (por tienda, área o pilar), ranking con semáforo, detalle, exportación a Excel y PDF |
| `apps-script/Code.gs` | Backend gratuito en Google Apps Script (guarda en Sheets y Drive) |
| `js/config.js` | **Único archivo a editar**: URL del backend, áreas, preguntas, semáforo |

**Cálculo:** % de cada S = puntos obtenidos / (preguntas x 4). % global = promedio de las 5 S (cada S pesa igual).
**Semáforo:** menos de 60 %, de 60 % a 79,9 % y desde 80 % (se cambia en `config.js`).
**Ranking:** usa la evaluación más reciente de cada tienda y área dentro del período filtrado.

El aplicativo viene vacío, sin datos de ejemplo. Mientras no se configure la URL del backend, cada evaluación se guarda solo en el dispositivo donde se llenó.

---

## Instalación (una sola vez, unos 15 minutos)

### Paso 1. Crear la hoja de cálculo y el backend
1. Cree un Google Sheets nuevo, por ejemplo "Consolidado 5S".
2. Menú **Extensiones > Apps Script**.
3. Borre el contenido de `Código.gs` y pegue todo el archivo `apps-script/Code.gs`. Guarde.
4. En la lista de funciones seleccione `configurar` y pulse **Ejecutar**. Acepte los permisos (Google advertirá que la app no está verificada: *Configuración avanzada > Ir a…*). Esto crea la hoja `Evaluaciones` y la carpeta `Evidencias 5S` en Drive.

### Paso 2. Publicar el backend
1. En Apps Script: **Implementar > Nueva implementación > Tipo: Aplicación web**.
2. *Ejecutar como*: **Yo**. *Quién tiene acceso*: **Cualquier usuario**.
3. Pulse **Implementar** y copie la URL que termina en `/exec`.

### Paso 3. Conectar el formulario
Abra `js/config.js` y pegue la URL:
```js
API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
```

### Paso 4. Publicar en GitHub Pages
1. Cree un repositorio en GitHub (por ejemplo `evaluacion-5s`) y suba todos los archivos de esta carpeta (botón **Add file > Upload files**).
2. En el repositorio: **Settings > Pages > Source: Deploy from a branch > main / (root) > Save**.
3. En un par de minutos queda en `https://SU-USUARIO.github.io/evaluacion-5s/`.
4. Comparta ese enlace con los evaluadores. En el celular pueden usar **Agregar a pantalla de inicio** para tenerlo como app.

> Si después cambia `Code.gs`, use **Implementar > Administrar implementaciones > Editar > Nueva versión** para que la URL siga siendo la misma.

---

## Uso sin internet
- Una vez abierto con internet, el formulario carga aunque no haya señal.
- Si se guarda sin conexión, la evaluación (con fotos) queda en el celular y el contador **Pendientes** lo muestra. Se envía sola al volver la conexión, o con el botón **Pendientes**.
- Lo diligenciado se guarda como borrador mientras se llena (las fotos no forman parte del borrador).

## Tiendas
No hay que configurarlas. El evaluador escribe el nombre de la tienda; el formulario le sugiere las que ya tienen evaluaciones, y si escribe una existente con otras mayúsculas, tildes o espacios, se guarda con el nombre ya registrado.

## Cambiar preguntas o áreas
Edite `js/config.js` en GitHub (ícono de lápiz). No cambie el `id` de una pregunta que ya tenga datos; para una pregunta nueva use un id nuevo (por ejemplo `S2P4`) y la hoja agregará la columna sola.

## Columnas de la hoja "Evaluaciones"
`ID`, `Fecha registro`, `Fecha`, `Tienda`, `Área`, `Auditor`, una columna por pregunta (`S1P1` … `S5P3`), `% S1` … `% S5`, `% Global`, `Obs S1` … `Obs S5`, `Observaciones generales`, `Fotos S1` … `Fotos S5` (enlaces a Drive).

## Privacidad
Cualquier persona con el enlace del formulario puede registrar evaluaciones y ver el dashboard. Las fotos quedan visibles para quien tenga su enlace; para dejarlas privadas ponga `COMPARTIR_FOTOS = false` en `Code.gs`.
