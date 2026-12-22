// Informe dentro del PDF (v1.5.0): al generar el PDF se guarda el informe completo en
// sus metadatos, y «Importar desde PDF» lo vuelve a crear en la app, con las fotos.
//
// - Los datos (todo `data`, con la firma y las notas de las fotos) van en el campo
//   «Keywords» del PDF como `FMDATA1:` + base64 del JSON (UTF-8). jsPDF no comprime el
//   diccionario Info, así que el texto queda tal cual dentro del archivo.
// - Las fotos NO se duplican: el PDF ya las trae como JPEG originales (jsPDF incrusta el
//   JPEG guardado sin recomprimir, con /Filter /DCTDecode). Al importar se sacan esos
//   objetos y se asocian a cada foto por su tamaño en bytes (y por orden). El logo y la
//   firma son PNG (/FlateDecode) y no se confunden.
// - Importar siempre crea un informe NUEVO (decisión de Juan, 22-12-2026): nunca pisa nada.
import { APP_VERSION } from './config.js';
import { getFoto, putFoto } from './photos.js';
import { uid } from './util.js';

const PREFIJO = 'FMDATA1:';

function aBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function deBase64(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Bytes -> texto latin1 (un carácter por byte, sin cambiar nada). */
function latin1(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return s;
}

/** Guarda el informe en los metadatos del PDF. Llamar justo antes de doc.output(). */
export async function incrustarInforme(doc, form, d) {
  const fotos = [];
  for (const f of Array.isArray(d.fotos) ? d.fotos : []) {
    let x = null;
    try { x = await getFoto(f.id); } catch { /* sin foto */ }
    fotos.push({ nota: f.nota || '', w: x?.w ?? f.w ?? null, h: x?.h ?? f.h ?? null, size: x?.blob?.size ?? null });
  }
  const payload = { t: 'formularios-merex', v: 1, app: APP_VERSION, form: form.id, data: d, fotos };
  const json = new TextEncoder().encode(JSON.stringify(payload));
  doc.setProperties({
    title: form.title,
    subject: 'Informe generado con Formularios Merex. Se puede volver a abrir en la app con «Importar desde PDF».',
    creator: `Formularios Merex v${APP_VERSION}`,
    keywords: PREFIJO + aBase64(json)
  });
}

/** Saca del PDF los JPEG incrustados, en el orden en que están en el archivo. */
function jpegsDelPdf(u8, txt) {
  const out = [];
  const re = /\/Filter\s*\/DCTDecode/g;
  let m;
  while ((m = re.exec(txt))) {
    const ini = txt.lastIndexOf(' obj', m.index);
    const st = txt.indexOf('stream', m.index);
    if (ini < 0 || st < 0) continue;
    const dict = txt.slice(ini, st);
    const lm = /\/Length\s+(\d+)\b(?!\s+\d+\s+R)/.exec(dict);
    if (!lm) continue;
    let p = st + 6;
    if (txt[p] === '\r') p++;
    if (txt[p] === '\n') p++;
    const len = Number(lm[1]);
    const bytes = u8.subarray(p, p + len);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) out.push(bytes);
    re.lastIndex = st + 6 + len;
  }
  return out;
}

/**
 * Lee un PDF generado por la app. Devuelve { payload, jpegs } o lanza un Error con un
 * mensaje para la persona.
 */
export async function leerInformeDePdf(file) {
  const u8 = new Uint8Array(await file.arrayBuffer());
  const txt = latin1(u8);
  if (!txt.startsWith('%PDF')) throw new Error('El archivo no es un PDF.');
  const i = txt.indexOf(PREFIJO);
  if (i < 0) throw new Error('Este PDF no trae los datos del informe. Solo se pueden importar los PDF generados con la versión 1.5.0 o posterior de la app.');
  const fin = txt.indexOf(')', i);
  let payload;
  try {
    const b64 = txt.slice(i + PREFIJO.length, fin).replace(/\\\r?\n|\s/g, '');
    payload = JSON.parse(new TextDecoder().decode(deBase64(b64)));
  } catch {
    throw new Error('Los datos del informe dentro del PDF están dañados.');
  }
  if (!payload || payload.t !== 'formularios-merex' || !payload.data || !payload.form) throw new Error('Los datos del informe dentro del PDF no se reconocen.');
  return { payload, jpegs: jpegsDelPdf(u8, txt) };
}

/**
 * Crea un informe NUEVO con lo que trae el PDF y vuelve a guardar sus fotos.
 * Devuelve { rec, fotos, faltan }.
 */
export async function crearInformeDesdePdf({ payload, jpegs }, saveRecord) {
  const id = uid();
  const data = JSON.parse(JSON.stringify(payload.data));
  const usados = new Set();
  const lista = [];
  let faltan = 0;
  for (const [n, f] of (payload.fotos || []).entries()) {
    let k = -1;
    if (f.size) k = jpegs.findIndex((b, j) => !usados.has(j) && b.length === f.size);
    if (k < 0 && f.size) k = jpegs.findIndex((b) => b.length === f.size); // la misma foto dos veces: jsPDF la guarda una vez
    if (k < 0 && !f.size) k = jpegs.findIndex((b, j) => !usados.has(j));
    if (k < 0) { faltan++; continue; }
    usados.add(k);
    const fid = uid() + n;
    const blob = new Blob([jpegs[k].slice()], { type: 'image/jpeg' });
    await putFoto({ id: fid, rec: id, blob, w: f.w, h: f.h, created: Date.now() });
    lista.push({ id: fid, nota: f.nota || '', w: f.w, h: f.h });
  }
  data.fotos = lista;
  const rec = { id, form: payload.form, v: 1, created: Date.now(), status: 'borrador', section: 0, importado: Date.now(), data };
  saveRecord(rec);
  return { rec, fotos: lista.length, faltan };
}
