# HANDOFF — formularios-merex

Última actualización: 2026-12-21

## Punto de partida exacto
- **v1.4.0 lista, SIN publicar (2026-12-21, noche):** pedido de Gabriel: **el semáforo de Arándanos sigue la norma** (Tabla 9 de MX-MC-01): rojo sobre el tope, amarillo desde el 80 % del tope, verde bajo eso; con tope 0 % no hay amarillo. Decisiones de Juan: lo que la Tabla 9 no tiene **no se pinta** (suma al total); la tabla «Bulk directo de huerto» **sale de Arándanos** (pantalla, PDF y PDF de tolerancias). Probada con Playwright, sin errores. Falta: commit + push y verla en el teléfono; mandar a Merex el PDF de tolerancias nuevo.
- **v1.3.0 publicada (commit `8b4faf2`, 2026-12-21; esta línea va en el próximo commit):** Arándanos ajustado a la **Norma de Calidad Merex MX-MC-01 V.01** (temporada 2026-2027) que mandó Gabriel el 21-12. Probada con Playwright (Pixel 7): migración de informes v1, pantalla, PDF del informe y PDF de tolerancias, sin errores de consola. Falta: verla en el teléfono («Versión 1.3.0»; como los teléfonos ya tienen la 1.2.1, **aquí debería aparecer por primera vez el aviso «Actualizar»**). Después, mandar a Merex el PDF de tolerancias nuevo (trae la Tabla 9 con columna «Corrección»).
- **v1.2.1 publicada** (commit `7eb0a09`, 2026-12-20; esta línea va en el próximo commit): **aviso de actualización**. Falta probarla en el teléfono. Ojo: los teléfonos con la 1.2.0 reciben la 1.2.1 a la manera vieja (al abrir la app recarga sola con «App actualizada. Recargando…»); **desde la 1.2.1 en adelante** sale el aviso con «Actualizar». Para probarlo de verdad hay que publicar después otra versión (1.2.2) con la app abierta.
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

### v1.2.1 — 2026-12-20 (publicada, commit `7eb0a09`)
Pendiente del HANDOFF: que la app avise cuando hay una versión nueva. Copiado de formularios-solvers v1.3.0 (`C:\dev\solvers-web\public\formularios`) con dos cambios.
- **Busca versiones nuevas** (`reg.update()`) al abrir, al volver a primer plano, al recuperar conexión y cada 30 min; registro con `updateViaCache: 'none'`. Antes el teléfono no miraba `sw.js` mientras la app instalada seguía abierta o en segundo plano.
- **`sw.js` instala con `cache: 'reload'`**: si no, la versión nueva podía instalarse con archivos viejos de la caché HTTP de GitHub Pages (10 min).
- **Distinto de Solvers: no recarga sola.** Cuando la versión nueva toma el control aparece arriba «Hay una versión nueva (x.y.z) — Actualizar» (`#upd`, fuera de `#app`). «Actualizar» corre el `cleanup` de la pantalla (guarda el borrador con `persist.flush()`) y recarga; la X («Ahora no») lo oculta y vuelve a aparecer en la pantalla siguiente. Así no se corta al inspector a mitad de un campo. Firma (se guarda al levantar el dedo) y fotos (IndexedDB) no se pierden.
- **Ajustes → «Versión de la app» → Buscar actualización**: fuerza la revisión y, si hay versión nueva, recarga sin preguntar (si en 8 s no tomó el control, recarga igual).
- 🐛 **Encontrado al probar (también está en Solvers):** el botón lee `sw.js` para saber la versión publicada, y el `fetch` del service worker lo guardaba en su caché y después respondía el viejo («Ya tienes la última versión» con una nueva publicada). Ahora `sw.js` no intercepta su propio archivo.
- Probado con Playwright (Chrome, Pixel 7) sirviendo la app y publicando 1.2.2 y 1.2.3 con la página abierta: 12/12 (sin aviso en la primera instalación, aviso sin recargar y con lo escrito intacto, «Ahora no» y reaparece, «Actualizar» guarda lo escrito 0 ms antes, botón de Ajustes con y sin versión nueva, sin errores de consola).

### v1.3.0 — 2026-12-21 (publicada, commit `8b4faf2`)
Norma de Calidad Merex MX-MC-01 V.01, «Arándanos frescos de exportación, formato bulk», temporada 2026-2027 (PDF de 21 págs. enviado por Gabriel). Decisiones de Juan (21-12): **el semáforo sigue siendo el de huerto**; la Tabla 9 de la norma (producto terminado) se agrega **solo como «cumple / no cumple»**; Durofel y FirmPro **los dos**; se dejan las filas que no están en la Tabla 9 (están en la lámina de defectos); se agregan «Daño por helada o granizo» y «Fruta colapsada»; «Pudrición blanda» y «Micelio» en **dos filas**.
- **Calibres (Tabla 3):** Pre-calibre < 12 mm · J 12,1–14 · SJ 14,1–16 · 16 UP > 16 mm. El **pre-calibre pasa de defecto de calidad a fila de la tabla de calibres**; ya no suma al total de calidad, pero **se resta del exportable**: exportable = 100 − condición − calidad − pre-calibre (así el exportable queda igual que antes).
- **Condición:** filas nuevas Micelio, Herida abierta cicatrizada (la norma la pone en condición, tope 1 %; antes estaba junto con russet en calidad), Fruta colapsada, Daño por helada o granizo. «Pudrición blanca / micelio» → «Pudrición blanda». «Exudación / rota (colapsado)» → «Exudación de jugo / rota». Calidad: «Russet / herida cicatrizada» → «Russet / cicatrices».
- **Semáforo de huerto (`tolerancias.js`), mismos rangos:** pudrición blanda y micelio dos parámetros «Ausente/Presente»; «Russet y cicatrices» = russet + herida abierta cicatrizada; «Exudación / colapsado» = exudación + fruta colapsada; pre-calibre se lee de la tabla de calibres. Daño por helada no tiene parámetro (suma al total).
- **Tabla 9 (`TERMINADO` en `tolerancias.js`):** un tope por defecto; cumple si el valor redondeado a 1 decimal ≤ tope. «Heridas abiertas» = herida abierta + partidura (la lámina las junta). Se ve bajo el semáforo en Condición y Calidad, en el Resumen, en la pág. 1 del PDF y en el PDF de tolerancias (con «Corrección»).
- **Lote objetado:** exportable < 75 % (norma, punto 3) → aviso en Revisión, exportable en rojo en la barra, el resumen y el PDF («OBJETADO»).
- **Firmeza:** lecturas «FirmPro (UFP)» además de Durofel; curva de firmeza con las 5 categorías de la Tabla 4 (Blando, Sensible, Firme, Muy firme, Extra firme) con sus rangos FirmPro/BAXLO a la vista. Nota de la norma: firmeza y calibre en una muestra aparte de 100 frutos.
- **Muestra:** la ayuda dice el tamaño según el lote (Tabla 2: < 4 pallets 500 g … > 12 pallets 2000 g).
- **Migración (`DATA_V = 2`, `migrarNorma`):** `calid.preCalibre` → `calibre.preCalibre` (si las dos tablas están en modos distintos, convierte con la muestra; si no puede, lo anota en Observaciones); `firmeza.blanda` → `blando`, `firmeza.ultraFirme` → `extraFirme`; agrega las lecturas `firmpro`.
- Motor (`engine.js`): las filas de `counts` muestran `hint` (Cerezas no usa hints, no cambia). `tolpdf.js`: imprime `TERMINADO` si el formulario la tiene y las notas largas ya no se montan.
- Probado con Playwright (Pixel 7): informe v1 con pre-calibre en calidad (modo cantidad y modo %) → migra bien; condición 13 %, calidad 25 %, pre-calibre 3 %, exportable 59 % (lote objetado); PDF de 2 págs. y PDF de tolerancias de 2 págs.; sin errores de consola.

### v1.4.0 — 2026-12-21 (sin publicar)
Gabriel (21-12, noche): el semáforo debe seguir la norma: fuera de parámetro = rojo, al 80 % del parámetro = amarillo, dentro = verde.
- **`tolerancias.js` de Arándanos reescrito:** `TOLERANCIAS` = Tabla 9 (10 parámetros de condición, 8 de calidad, con `max`). `nivel`: valor redondeado a 1 decimal > tope → C/3 rojo; ≥ 80 % del tope (`AVISO`, `limiteAviso`, redondeado a 1 decimal) → B/2 amarillo; si no, A/1 verde. Tope 0 → sin amarillo. Se mantienen las letras A/B/C y 1/2/3.
- **Sin color** (suman al total, no se pintan): sobre madura, con pedicelo, contaminación, colapsada, helada, otros; y pre-calibre, pulpa oxidada y Brix (antes tenían rango de huerto). «Heridas abiertas» sigue siendo herida abierta + partidura (por confirmar con Gabriel).
- **Fuera:** la tabla de huerto, el bloque «cumple / no cumple» (`TERMINADO`, `evaluarTerminado`) de pantalla, resumen y pág. 1 del PDF (el semáforo ya es eso). La pág. 2 del PDF muestra la Tabla 9 con sus rangos verde/amarillo/rojo.
- `tolpdf.js`: el título y la explicación de cómo se clasifica los puede dar el formulario (`tolerancias.titulo`, `tolerancias.clasifica`); Cerezas sigue con los de huerto. Aviso de Cerezas corregido (ya no dice «la misma tabla que Arándanos»).
- Con los datos de prueba (condición 13 %, calidad 25 %): pudrición blanda 1 % rojo, pedicelo desgarrado 3 % rojo, fruta blanda 5 % amarillo, machucón 4 % amarillo, total condición rojo; inmadura verde 4 % y roja 8 % rojo, russet 6 % y restos florales 5 % amarillo, bloom 2 % verde, total calidad rojo.

## Pendiente
- Código y Revisión del documento Merex → `js/forms/cerezas/schema.js` (`codigo`, `revision`).
- Prueba de uso real (Android e iPhone): cámara, Compartir, firma, espacio para fotos. (Vista general en el teléfono de Juan: OK.)
- Confirmar con Merex el cruce de parámetros y el criterio de "peor parámetro".
- Arándanos: Código y Revisión del formulario (la norma es MX-MC-01; la planilla tendría su propio código).
- Arándanos: confirmar con Gabriel que «Heridas abiertas» de la Tabla 9 incluye la partidura, y que el pre-calibre se resta del exportable.
- Arándanos: ¿la línea del 80 % cuenta como amarillo justo en el 80 % (hoy sí: fruta blanda 4,8 % = amarillo)?
- Cerezas: pedir a Merex su tabla de tolerancias (la actual es la de arándanos).
- Mandar a Merex los PDF de tolerancias (Arándanos y Cerezas) para que los revisen.
- Publicar la v1.2.1 y, con una versión siguiente, ver el aviso «Actualizar» en un teléfono real (Android e iPhone).
- formularios-solvers tiene el mismo error de `sw.js` guardado en caché (su botón «Buscar actualización» puede decir que no hay versión nueva): corregirlo allá con la misma línea.
- Lugar central para descargar los informes (pregunta de Gabriel, 19-12).
