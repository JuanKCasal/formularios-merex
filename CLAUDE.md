# CLAUDE.md — formularios-merex

Instrucciones para Claude al trabajar en este repositorio. **Al empezar una sesión, lee también `HANDOFF.md`** (estado actual y punto de partida).

## Qué es
Formularios web de control de calidad para **Merex** (agrícola), pensados para el teléfono del inspector. Hay dos: **Informecampo Cerezas** (v1.0) e **Informecampo Arándanos** (v1.2). Se llenan por secciones, calculan porcentajes, totales y tolerancias, adjuntan fotos y generan un PDF (el de Cerezas replica el formato impreso de Merex). Pueden venir más.

- Dueño: Juan (juankcasal). Cliente/usuaria principal: Francisca Bastías (QC Merex).
- En línea: https://juankcasal.github.io/formularios-merex/ (GitHub Pages desde `main` /).
- Repo: https://github.com/JuanKCasal/formularios-merex (público).
- Idioma: todo en **español** (código comentado, textos de la app, respuestas a Juan).

## Arquitectura
- Sitio **estático**, sin build ni dependencias: HTML + CSS + JavaScript con módulos ES. jsPDF 2.5.2 y fflate 0.8.4 (zip, para el Excel) en `vendor/`.
- PWA: `sw.js` cachea todo (`ASSETS`) para uso sin señal.
- Sin login ni servidor. Datos solo en el teléfono:
  - informes en localStorage (`fm:rec:<id>`), ajustes en `fm:settings`;
  - fotos en IndexedDB (base `formularios-merex`, almacén `fotos`, índice `rec`).
- Rutas con `#`: `#/`, `#/f/<form>`, `#/f/<form>/<id>`, `#/ajustes`.

## Estructura
```
index.html, manifest.webmanifest, sw.js
css/app.css                     estilos (móvil primero)
js/app.js                       pantallas: inicio, lista, editor, ajustes (respaldo JSON)
js/engine.js                    motor genérico: dibuja campos desde el esquema y hace cálculos
js/storage.js                   localStorage
js/photos.js                    fotos: IndexedDB, compresión (1600 px JPEG), galería, datos para el PDF
js/signature.js, ui.js, util.js
js/tolpdf.js                    PDF de la tabla de tolerancias vigente (botón en la lista de cada formulario)
js/pdfdata.js                   el informe dentro del PDF y «Importar desde PDF» (v1.5.0)
js/xlsx.js                      escribir y leer .xlsx (genérico: estilos, tabla, semáforo, listas, tablas dinámicas)
js/excel.js                     base en Excel: columnas, hojas, «Importar desde Excel» (v1.6.0)
js/forms/registry.js            lista de formularios
js/forms/cerezas/schema.js      secciones, newData, migrate (DATA_V)
js/forms/cerezas/fields.js      filas de cada tabla (color, calibres, condición, calidad, oxidada, FirmPro)
js/forms/cerezas/compute.js     totales, avisos, resumen, barra inferior, decorate (semáforo en pantalla)
js/forms/cerezas/tolerancias.js rangos "Bulk directo de huerto" y cruce filas→parámetros
js/forms/cerezas/pdf.js         PDF A4 (pág. 1 formato Merex, pág. 2 tolerancias y cierre, anexo fotos)
js/forms/arandanos/             mismo esquema: schema, fields (calibres J/SJ/16 UP, defectos = parámetros de la tabla),
                                compute, tolerancias (tabla «Bulk directo de huerto» de arándanos), pdf
```

Tipos de campo del motor: text, date, time, number, seg, check3, heading, note, dist (cant/% sobre la muestra; `noTotal`, `totalLabel`; filas con `data-row="<k>.<id>"`), readings, counts, textarea, signature, summary, slot (lo llena el formulario), photos.

## Reglas al cambiar código
- **El informe viaja dentro del PDF (v1.5.0, `js/pdfdata.js`)**: todo `pdf.js` nuevo debe llamar `await incrustarInforme(doc, form, d)` antes de `doc.output`, y las fotos deben seguir incrustándose como el JPEG guardado (si se recomprimieran, «Importar desde PDF» no las encontraría por tamaño). Si cambia la forma de `data`, `migrate` adapta también lo importado.
- **Base en Excel (v1.6.0, `js/excel.js`)**: una fila por informe. Las columnas salen solas de `sections`; lo propio va en `form.excel` (prefijos por tabla, `noExportable`, filtros, `equivale`). Reglas:
  - La app reconoce las columnas **por el encabezado** (sin tildes ni mayúsculas): si se cambia el rótulo de un campo o una fila, los Excel viejos dejan de traer esa columna. Cambiar `label` = pensar en eso.
  - Los topes para fórmulas y colores salen de `umbral(p)` de cada `tolerancias.js`; si cambia la forma de clasificar, cambiar `nivel` **y** `umbral`. Si cambia cómo se calcula el exportable, cambiar también `excel.noExportable`.
  - Importar **actualiza por ID, crea lo que falta y nunca borra**; solo escribe los campos que cambiaron; no toca fotos ni firma. `Huella` (datos al exportar) distingue «cambió en el Excel» de «cambió en el teléfono»; si cambió en los dos, se pregunta. `canonico()` tiene que cubrir todo tipo de campo nuevo del motor.
  - `saveRecord(rec, { updated })`: abrir o recorrer un informe NO cambia «Editado» (la importación decide con esa fecha cuál es más nuevo).
  - Las fórmulas van como celdas (A1) y, para las filas nuevas, como fórmula de columna de la tabla: las dos salen de la misma plantilla `{id}`.
- **Versión**: en cada cambio publicable, subir `VERSION` en `sw.js` **y** `APP_VERSION` en `js/config.js`; si no, los teléfonos siguen con la versión en caché.
- **Archivos nuevos** → agregarlos a `ASSETS` de `sw.js`.
- **Actualizaciones (v1.2.1)**: la app busca versiones nuevas sola (al abrir, al volver, al reconectar, cada 30 min) y, cuando la nueva toma el control, muestra «Hay una versión nueva — Actualizar»; NO recarga sola (el inspector puede estar escribiendo). «Actualizar» corre el `cleanup` de la pantalla antes de recargar. El `fetch` de `sw.js` no debe interceptar `sw.js` (la app lo lee para saber la versión publicada) y la instalación pide los archivos con `cache: 'reload'`.
- **Compatibilidad de datos**: los informes viven en los teléfonos. Si se mueven/renombran claves, subir `DATA_V` en `schema.js` y adaptar en `migrate(d)` (se ejecuta al abrir el informe). Nunca romper borradores existentes.
- **Tolerancias**: rangos y equivalencias solo en `tolerancias.js`. Valor redondeado a 1 decimal; ≤a verde, ≤b amarillo, >b rojo; `pres` = rojo si >0; `min` (Brix) = rojo bajo el mínimo.
- **PDF**: textos fijos en negro, datos en azul; colores del semáforo iguales a la tabla Merex (verde 146,208,80 · amarillo 255,255,0 · rojo 255,0,0). Revisar que la pág. 1 no se desborde al agregar filas.
- Nuevo formulario: copiar `js/forms/arandanos/` (o `cerezas/`), registrarlo en `js/forms/registry.js`, sumar sus archivos a `ASSETS`. Usar listas recordadas con nombre propio (p. ej. `variedadArandano`) para no mezclar especies. Opcional: `dupKeep`, `dupNext`, `dupTitle` para el botón de duplicar.
- **Las tolerancias no se editan en el teléfono** (decisión de Juan): Merex revisa el PDF de la tabla y Juan cambia `tolerancias.js`. Cada `schema.js` expone `tolerancias` (`aviso`, `notas`) para ese PDF.
- **Arándanos sigue la Norma de Calidad Merex MX-MC-01 V.01** (temporada 2026-2027): calibres (Tabla 3), curva de firmeza (Tabla 4), defectos (Tabla 9 y lámina). Desde la v1.4.0 el semáforo es la Tabla 9 (`TOLERANCIAS` con `max`): rojo sobre el tope, amarillo desde el 80 % del tope, verde bajo eso; lo que la tabla no tiene no se pinta. La tabla de huerto ya no se usa en Arándanos; exportable < 75 % = lote objetado (`EXPORTABLE_MIN`). El pre-calibre es fila de calibres y se resta del exportable.
- **Tolerancias de Cerezas por confirmar**: la tabla que usa Cerezas es la misma que Francisca mandó como de arándanos (28-11).
- Pendiente conocido: `codigo` y `revision` del documento Merex en `schema.js` (vacíos).

## Probar
- Local: `py -m http.server 8000` (en la PC Elizabeth `python` es el de Inkscape) en la carpeta y abrir http://localhost:8000 (los módulos no funcionan con file://).
- Pruebas automáticas: Playwright (Python) con `devices['Pixel 7']` / `['iPhone 13']`, `service_workers='block'`; revisar errores de consola, descargar el PDF y mirarlo (pdftoppm). Arándanos, datos del WhatsApp de Gabriel (19-12) en %: condición 13 (C) · calidad 28 (3) · exportable 59 (desde v1.3.0 el pre-calibre sale de calidad: con 3 % de pre-calibre, calidad 25 y exportable 59, lote objetado). Cerezas, datos de ejemplo de la hoja Merex: condición 20,8 · calidad 9,4 · suma 30,2 · exportable 69,8 (con el criterio v1.0, antes de mover Pitting a condición).

- Excel: validar cada parte contra `sml.xsd`, borrar los resultados guardados (`<v>`) y recalcular en LibreOffice (si no, LibreOffice confía en ellos y la comparación no prueba nada), y comparar con lo que calcula la app. Ida y vuelta: descargar e importar el mismo archivo debe dar «sin cambios».

## Publicar (PowerShell, en C:\dev\formularios-merex)
1. Subir versiones (ver arriba).
2. `git add .` → `git commit -m "..."` → `git push`. GitHub Pages publica en 1–2 min.

## Forma de trabajo con Juan
- Responder en español.
- Cuando la sesión se alargue (muchos pasos, archivos grandes, o la conversación ya se resumió), al terminar el paso en curso: actualizar `HANDOFF.md` con el punto de partida exacto, recomendar abrir sesión nueva y preguntar si prefiere seguir. No empezar un bloque grande nuevo sin preguntar.
- Al cerrar un bloque de trabajo, actualizar `HANDOFF.md` (y el doc `claude/estado-y-handoff.md` del proyecto).
