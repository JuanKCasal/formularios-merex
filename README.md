# Formularios Merex

Formularios web de control de calidad para Merex, pensados para usarse en el teléfono.
Hay dos: **Informecampo Cerezas** e **Informecampo Arándanos**. Se llenan por secciones, calculan los porcentajes y totales, y al terminar descargan o comparten un PDF.

Publicado en: https://juankcasal.github.io/formularios-merex/

## Cómo funciona

- Es una página estática (HTML, CSS y JavaScript, sin servidor) publicada en GitHub Pages.
- **Funciona sin señal** una vez abierta: se puede instalar en el teléfono (Android: «Instalar app»; iPhone: Compartir → «Agregar a inicio»).
- **Los datos se guardan solo en el teléfono** (localStorage) a medida que se escribe. Los informes quedan como borradores y se retoman cuando se quiera.
- Sin usuarios ni claves. El nombre del inspector y las listas de productores, variedades y lotes se recuerdan en el teléfono.
- El PDF se genera en el propio teléfono con [jsPDF](https://github.com/parallax/jsPDF) (incluido en `vendor/`).
- La base en Excel también se arma y se lee en el teléfono, con [fflate](https://github.com/101arrowz/fflate) (incluido en `vendor/`).
- En **Ajustes y respaldo** se puede descargar un respaldo JSON de todos los informes y restaurarlo en otro equipo.

> En iPhone, Safari puede borrar los datos de sitios que no se usan en 7 días. Instalar la app en la pantalla de inicio lo evita.

## Informecampo Cerezas

Secciones: Recepción · Temperatura y envase · Color · Calibres · Defectos de condición · Defectos de calidad · Firmeza y Brix · Fotos · Observaciones y firma · Resumen y PDF.

Cálculos:

- Unidad de la muestra a elegir por informe: gramos o n° de frutos.
- % de cada fila = cantidad ÷ muestra × 100 (en color, calibres y defectos también se puede ingresar el % directo).
- Total condición, total calidad, suma total de defectos y **estimación exportable = 100 − suma**.
- Desde v1.1 (pedido Merex): Daño insecto, Pitting y Herida abierta son defectos de **condición**; Sutura sigue en calidad. Los informes guardados con v1.0 se adaptan solos al abrirlos.
- **Tolerancias «Bulk directo de huerto»** (`js/forms/cerezas/tolerancias.js`): semáforo verde / amarillo / rojo (A-B-C en condición, 1-2-3 en calidad) en cada defecto, en los totales, en la barra inferior, en el resumen y en el PDF (página 2 con la tabla completa). Los rangos y las equivalencias entre filas y parámetros se cambian en ese archivo.
- Frutos pulpa oxidada se mide aparte y no suma al total de condición.
- Firmeza FirmPro: n° de frutos por categoría → %.
- Brix Dark y Light: varias lecturas con promedio.
- Avisos: distribución de color o calibres que no suma 100 %, defecto mayor que la muestra, datos faltantes.

## Informecampo Arándanos

Secciones: Recepción (con N° de muestra) · Temperatura y envase · Calibres (J 12-13,9 · SJ 14-15,9 · 16 UP) · Defectos de condición · Defectos de calidad · Firmeza y Brix (Durofel, curva de firmeza, lecturas de Brix) · Fotos · Observaciones y firma · Resumen y PDF.

- Un informe por muestra; el botón de duplicar crea la siguiente muestra del mismo lote.
- Defectos y semáforo según la tabla **«Tolerancias Bulk Directo de Huerto» de arándanos** (`js/forms/arandanos/tolerancias.js`).
- T° pulpa, Durofel y Brix: varias lecturas con promedio, mínimo y máximo.

En la lista de cada formulario, **«Tabla de tolerancias (PDF)»** imprime la tabla vigente con una columna «Corrección» para que Merex la revise. Los cambios se hacen en `js/forms/<id>/tolerancias.js` y se publican.

**Base en Excel** (v1.6.0): en la lista de cada formulario, **«Descargar base en Excel»** genera un archivo con una fila por informe y todos sus datos (sin fotos ni firma), más un resumen con filtros, tres tablas dinámicas y el semáforo de tolerancias. **«Importar desde Excel»** lo trae de vuelta: actualiza los informes que ya están (por ID), crea los que faltan y nunca borra. Sirve para corregir en Excel y para juntar los informes de varios teléfonos.

Fotos: hasta 12 por informe (cámara o galería), con comentario. Se reducen a 1600 px y se guardan en IndexedDB del teléfono; salen como anexo al final del PDF (2 por página) y se incluyen en el respaldo JSON.

**Pendiente:** los valores de *Código* y *Revisión* del documento Merex se completan en `js/forms/cerezas/schema.js` (`codigo` y `revision`).

## Estructura

```
index.html                  página única (rutas con #)
manifest.webmanifest        datos para instalar la app
sw.js                       service worker (uso sin conexión)
css/app.css                 estilos
js/app.js                   pantallas: inicio, lista, editor, ajustes
js/engine.js                motor genérico: dibuja campos desde el esquema y calcula
js/storage.js               guardado local
js/photos.js                fotos (IndexedDB, compresión, galería)
js/forms/registry.js        lista de formularios
js/forms/cerezas/           schema.js (campos), fields.js (filas), compute.js (totales y avisos), tolerancias.js, pdf.js
js/xlsx.js, js/excel.js      base en Excel (escribir y leer .xlsx; columnas, hojas e importación)
vendor/jspdf.umd.min.js     generador de PDF
vendor/fflate.umd.min.js    compresión zip para el Excel
img/, icons/                logo e íconos
```

## Agregar un formulario nuevo

1. Copiar `js/forms/cerezas/` a `js/forms/<nuevo>/` y ajustar campos, cálculos y PDF.
2. Registrarlo en `js/forms/registry.js`.
3. Sumar sus archivos a la lista `ASSETS` de `sw.js`.

## Publicar cambios

1. Subir la versión en `sw.js` (`VERSION`) y en `js/config.js` (`APP_VERSION`). Si no se sube, los teléfonos siguen usando la versión guardada.
2. `git add . && git commit -m "..." && git push`
3. GitHub Pages publica en uno o dos minutos. Los teléfonos se actualizan solos la próxima vez que abren la app con señal.

## Probar en el PC

Hace falta un servidor local (los módulos de JavaScript no funcionan abriendo el archivo directamente):

```
cd C:\dev\formularios-merex
py -m http.server 8000
```

y abrir http://localhost:8000
