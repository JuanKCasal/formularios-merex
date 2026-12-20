# HANDOFF — formularios-merex

Última actualización: 2026-12-20

## Punto de partida exacto
- **v1.2.1 lista, SIN publicar** (2026-12-20): **aviso de actualización**. Falta que Juan haga commit + push y lo pruebe en el teléfono. Ojo: los teléfonos con la 1.2.0 reciben la 1.2.1 a la manera vieja (al abrir la app recarga sola con «App actualizada. Recargando…»); **desde la 1.2.1 en adelante** sale el aviso con «Actualizar». Para probarlo de verdad hay que publicar después otra versión (1.2.2) con la app abierta.
- **v1.2.0 publicada** (commit `34b0a45`, 2026-12-20; esta línea quedó sin commit, va en el próximo): formulario nuevo **Informecampo Arándanos** junto al de Cerezas. Probado con Playwright (Pixel 7 / iPhone 13) con los datos del WhatsApp de Gabriel (19-12): condición 13 % (C), calidad 28 % (3), exportable 59 %, sin errores de consola. Falta: revisarla en el teléfono (abajo debe decir «Versión 1.2.0») y mandar a Merex los PDF de tolerancias.
- **Confirmado (2026-12-20):** la tabla «Tolerancias Bulk Directo de Huerto» es de **arándanos**: Gabriel la mandó por WhatsApp el 27-11 («tenemos estos parámetros para control de calidad en arándanos») y Francisca la reenvió el 28-11. En Cerezas (v1.1.0) quedó puesta por error. **Pendiente:** que Merex mande la tabla de cerezas; mientras tanto el semáforo de Cerezas usa la de arándanos.
- **Decisión de Juan (2026-12-20): el semáforo NO se edita desde el teléfono.** En la lista de cada formulario hay un botón «Tabla de tolerancias (PDF)» (`js/tolpdf.js`) que imprime la tabla vigente con la columna «Corrección» y líneas para firma; Merex la revisa, se la devuelve a Juan y él actualiza `js/forms/<id>/tolerancias.js` y publica. La de Cerezas lleva el aviso «pendiente de confirmar».
- Gabriel preguntó (WhatsApp 19-12) **dónde descargar las planillas** que llenó QC en Cerezas: hoy solo existen en el teléfono de quien las llenó (y en los PDF que compartió). Si se quiere un lugar central, es un desarrollo aparte.

## Historial

### v1.0.0 — 2026-11-23 (publicada, commit `df2ddf1`)
- Informecampo Cerezas completo: inicio con menú de formularios, lista de informes (borradores / PDF generado, duplicar con mismo productor, eliminar), editor por pasos con barra de totales fija, ajustes (inspector, listas recordadas, respaldo/restaurar JSON).
- Guardado automático en localStorage; PWA sin conexión; PDF réplica del formato Merex con datos en azul; compartir con Web Share (o descarga).
- Probado con Playwright (Pixel 7 / iPhone 13) usando la hoja de ejemplo: condición 20,8 · calidad 9,4 · suma 30,2 · exportable 69,8.

### v1.1.0 — 2026-11-27 (publicada, commit `82f54aa`)
Pedido de Francisca Bastías por correo + tabla "Tolerancias Bulk Directo de Huerto" por WhatsApp.
- **Defectos**: Daño insecto, Pitting y Herida abierta → condición. Filas nuevas de la tabla: condición (desgarro pedicelar, exudación/colapsado, fruta sobre madura); calidad (contaminación/residuos/elem. extraños, insectos, pre-calibre, resto floral, falta de pruina). "Tierra / residuo" ahora se llama "Polvo / tierra" (misma clave `tierra`). Frutos pulpa oxidada en tabla aparte (`oxid`), no suma al total de condición.
- **Migración**: informes v1.0 mueven `calid.danoInsecto/pitting` → `cond.*` al abrirse (`migrate`, `DATA_V = 2`).
- **Tolerancias** (`tolerancias.js`): semáforo A/B/C (condición) y 1/2/3 (calidad) en filas, totales, barra inferior, tarjeta por sección, resumen y PDF (pág. 2 con la tabla completa).
  - Cruce acordado con Juan: partidura = lateral + apical + medialuna + por agua; machucón + machucón de hombros; pudrición + pudrición seca = "pudrición blanca/micelio"; deshidratación = fruta deshidratada; russet y cicatrices = russet + herida cicatrizada; pedicelo = frutos s/ pedicelo; polvo/tierra = tierra; frutos rojos = color "rojo claro"; frutos verdes = color "falta de color"; Brix = promedio de lecturas Dark + Light (<8 rojo).
  - Filas vacías cuentan como 0 si la tabla tiene datos.
  - Supuesto de Claude (confirmar con Merex): el resumen muestra el "peor parámetro" de cada grupo además del color del total.
- **Fotos** (`js/photos.js`): sección "Fotos", cámara o galería, máx. 12, comentario por foto; JPEG 1600 px en IndexedDB; anexo PDF 2 por página; incluidas en el respaldo JSON; se borran al eliminar el informe; no se copian al duplicar.
- **PDF**: pág. 1 formato Merex con semáforo; pág. 2 tolerancias + firmeza/Brix + observaciones + firma; después continuación de observaciones y anexo fotográfico (~1 MB con 3 fotos).
- Probado con Playwright (Pixel 7 / iPhone 13): migración, fotos, PDF lleno y vacío, observaciones largas, respaldo con fotos y borrado de fotos; sin errores de consola.

### v1.2.0 — 2026-12-20 (publicada, commit `34b0a45`)
Pedido de Gabriel Moraga por WhatsApp (19-12): el mismo formulario con la opción Cerezas y Arándanos.
- **Informecampo Arándanos** (`js/forms/arandanos/`): recepción (productor, campo/huerto, cuartel, variedad, fecha y hora, **N° muestra**, lote, guía, envases, kilos, muestra en n° frutos o gramos); temperatura (lecturas de T° pulpa con prom./mín./máx., T° camión, T° ambiente) y envase; **calibres J (12-13,9) · SJ (14-15,9) · 16 UP** (como el informe de LPS); defectos de condición y calidad; pulpa oxidada aparte; firmeza **Durofel** (lecturas) y **curva de firmeza** (blanda, firme, muy firme, ultra firme); **Brix** (lecturas); fotos; observaciones y firma; resumen y PDF.
- **Defectos = parámetros de la tabla de tolerancias de arándanos** (correo de Francisca del 28-11), una fila por parámetro, con el nombre de Gabriel cuando difiere: partidura / grieta por agua, desgarro pedicelar (pedicelo desgarrado), exudación / rota, russet / herida cicatrizada, pedicelo (con pedicelo), frutos rojos (inmaduro rojo); más «Otros» en cada tabla. Brix = promedio de las lecturas (< 8 rojo).
- **Una muestra por informe.** En la lista, el botón de duplicar crea la «siguiente muestra (mismo lote)»: conserva productor, campo, cuartel, variedad, lote, guía, envase, unidad, muestra e inspector, y sube el N° de muestra. (Cambio genérico en `app.js`: `form.dupKeep`, `form.dupNext`, `form.dupTitle`; Cerezas sigue igual.)
- Listas recordadas propias (`variedadArandano`, `campoArandano`, `cuartel`) para no mezclar variedades de cereza y arándano; nombres en Ajustes.
- PDF A4: pág. 1 recepción, temperaturas, envase, calibres, defectos con semáforo y resumen; pág. 2 tolerancias, lecturas (Durofel, Brix, T° pulpa), curva de firmeza, observaciones y firma; anexo de fotos. Archivo `Informecampo_Arandanos_<productor>_<fecha>_M<muestra>_L<lote>.pdf`.
- **Tabla de tolerancias en PDF** (ambos formularios): botón en la lista; A4 apaisado, una hoja, con qué filas del formulario forman cada parámetro, columna «Corrección», notas de cómo se clasifica y firma. Cada `schema.js` expone `tolerancias` (TOLERANCIAS, NIVELES, rangos, `aviso`, `notas`).
- Pendiente: Código y Revisión del documento (`js/forms/arandanos/schema.js`); confirmar categorías de la curva de firmeza.

### v1.2.1 — 2026-12-20 (lista, sin publicar)
Pendiente del HANDOFF: que la app avise cuando hay una versión nueva. Copiado de formularios-solvers v1.3.0 (`C:\dev\solvers-web\public\formularios`) con dos cambios.
- **Busca versiones nuevas** (`reg.update()`) al abrir, al volver a primer plano, al recuperar conexión y cada 30 min; registro con `updateViaCache: 'none'`. Antes el teléfono no miraba `sw.js` mientras la app instalada seguía abierta o en segundo plano.
- **`sw.js` instala con `cache: 'reload'`**: si no, la versión nueva podía instalarse con archivos viejos de la caché HTTP de GitHub Pages (10 min).
- **Distinto de Solvers: no recarga sola.** Cuando la versión nueva toma el control aparece arriba «Hay una versión nueva (x.y.z) — Actualizar» (`#upd`, fuera de `#app`). «Actualizar» corre el `cleanup` de la pantalla (guarda el borrador con `persist.flush()`) y recarga; la X («Ahora no») lo oculta y vuelve a aparecer en la pantalla siguiente. Así no se corta al inspector a mitad de un campo. Firma (se guarda al levantar el dedo) y fotos (IndexedDB) no se pierden.
- **Ajustes → «Versión de la app» → Buscar actualización**: fuerza la revisión y, si hay versión nueva, recarga sin preguntar (si en 8 s no tomó el control, recarga igual).
- 🐛 **Encontrado al probar (también está en Solvers):** el botón lee `sw.js` para saber la versión publicada, y el `fetch` del service worker lo guardaba en su caché y después respondía el viejo («Ya tienes la última versión» con una nueva publicada). Ahora `sw.js` no intercepta su propio archivo.
- Probado con Playwright (Chrome, Pixel 7) sirviendo la app y publicando 1.2.2 y 1.2.3 con la página abierta: 12/12 (sin aviso en la primera instalación, aviso sin recargar y con lo escrito intacto, «Ahora no» y reaparece, «Actualizar» guarda lo escrito 0 ms antes, botón de Ajustes con y sin versión nueva, sin errores de consola).

## Pendiente
- Código y Revisión del documento Merex → `js/forms/cerezas/schema.js` (`codigo`, `revision`).
- Prueba de uso real (Android e iPhone): cámara, Compartir, firma, espacio para fotos. (Vista general en el teléfono de Juan: OK.)
- Confirmar con Merex el cruce de parámetros y el criterio de "peor parámetro".
- Arándanos: Código y Revisión; confirmar las categorías de la curva de firmeza.
- Cerezas: pedir a Merex su tabla de tolerancias (la actual es la de arándanos).
- Mandar a Merex los PDF de tolerancias (Arándanos y Cerezas) para que los revisen.
- Publicar la v1.2.1 y, con una versión siguiente, ver el aviso «Actualizar» en un teléfono real (Android e iPhone).
- formularios-solvers tiene el mismo error de `sw.js` guardado en caché (su botón «Buscar actualización» puede decir que no hay versión nueva): corregirlo allá con la misma línea.
- Lugar central para descargar los informes (pregunta de Gabriel, 19-12).
