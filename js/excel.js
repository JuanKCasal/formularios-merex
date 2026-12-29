// Base de datos en Excel (v1.6.0): «Descargar base en Excel» e «Importar desde Excel».
//
// Un archivo por formulario, con UNA FILA POR INFORME y todos sus datos (menos las fotos y
// la firma). Las columnas salen solas del esquema del formulario (schema.js → sections): si
// se agrega una fila o un campo al formulario, aparece aquí sin tocar nada. Lo propio de
// cada formulario (prefijos, filtros, exportable) va en `form.excel`.
//
// Hojas: Resumen (con filtros) · Dinámica lotes · Dinámica defectos · Base · Tolerancias ·
// Instrucciones · Listas (oculta: listas desplegables e identificación del archivo).
//
// Reglas de la importación (decididas el 29-12-2026):
// - Se reconoce cada informe por su ID. Si está en el teléfono se ACTUALIZA; si no, se crea.
//   Nunca se borra nada: un informe que no viene en el Excel queda como estaba.
// - Solo se escriben los campos que de verdad cambiaron. Fotos y firma no se tocan.
// - «Huella» = resumen de los datos al exportar. Con ella se sabe si la fila se cambió en el
//   Excel, si el informe se cambió en el teléfono, o las dos cosas (ahí se pregunta).
// - Si una tabla trae cantidades y % que no cuadran, manda el % (es lo que se ve y se analiza).
import { APP_VERSION } from './config.js';
import { Libro, cacheDinamica, dinamica, leerXlsx, ref, serial } from './xlsx.js';
import { computeGeneric } from './engine.js';
import { num, fmt, uid, safeName, todayISO, fechaHoraCL } from './util.js';

const TABLA = 'BaseInformes';
const MARCA = 'formularios-merex-base';
const F0 = 2;            // primera fila de datos de la hoja Base (desde 0): grupo, encabezado, datos
const MIN_FILAS = 5000;  // hasta dónde miran las fórmulas del Resumen (deja sitio para agregar filas)

const vacio = (v) => v === undefined || v === null || String(v).trim() === '';
const conComa = (n) => String(n).replace('.', ',');
const red = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const norma = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/* ---------------------------- Columnas ---------------------------- */

/** Campos del formulario que se llenan, en orden, con su sección. */
function campos(form) {
  const out = [];
  form.sections.forEach((s) => s.items.forEach((f) => { if (f.k) out.push({ ...f, sec: s }); }));
  return out;
}

const nombreDe = (form, f) => form.excel.nombres?.[f.k] || f.label;

/**
 * Columnas de la base. Cada una: { id, n (encabezado), g (grupo), t (tipo), w, f (fórmula
 * con {id} de otras columnas), v(d, calc, rec) -> valor }.
 */
export function columnas(form) {
  const X = form.excel;
  const T = form.tolerancias;
  const grupos = [];
  const gr = (n) => { let g = grupos.find((z) => z.n === n); if (!g) { g = { n, cols: [] }; grupos.push(g); } return g.cols; };
  const cant = [];

  for (const f of campos(form)) {
    const g = gr(f.sec.title);
    const n = nombreDe(form, f);
    if (f.type === 'text' || f.type === 'textarea') g.push({ id: f.k, n, t: 'txt', w: f.type === 'textarea' ? 40 : f.k === 'productor' ? 26 : 18, v: (d) => (vacio(d[f.k]) ? null : String(d[f.k]).trim()) });
    else if (f.type === 'number') g.push({ id: f.k, n: f.unit ? `${n} (${f.unit})` : n, t: f.int ? 'int' : 'num', v: (d) => num(d[f.k]) ?? (vacio(d[f.k]) ? null : String(d[f.k]).trim()) });
    else if (f.type === 'date') g.push({ id: f.k, n, t: 'fecha', w: 12, v: (d) => isoASerial(d[f.k]) });
    else if (f.type === 'time') g.push({ id: f.k, n, t: 'hora', w: 9, v: (d) => hmASerial(d[f.k]) });
    else if (f.type === 'seg' || f.type === 'check3') {
      const op = f.options || [{ v: 'cumple', l: 'Cumple' }, { v: 'nocumple', l: 'No cumple' }];
      g.push({ id: f.k, n, t: 'opc', op, w: 13, v: (d) => op.find((o) => o.v === d[f.k])?.l ?? null });
    } else if (f.type === 'dist') {
      const p = X.prefijos[f.k];
      const una = f.rows.length === 1;
      const cs = f.rows.map((r) => `${f.k}.${r.id}.cant`);
      const base = f.base || 'muestra';
      const hay = una ? `{${cs[0]}}` : `{${cs[0]}:${cs[cs.length - 1]}}`;
      f.rows.forEach((r) => {
        if (r.otros) g.push({ id: `${f.k}.${r.id}.nombre`, n: `${p} ${r.l}: cuál`, t: 'txt', w: 16, v: (d) => (vacio(d[`${f.k}.${r.id}.nombre`]) ? null : String(d[`${f.k}.${r.id}.nombre`]).trim()) });
      });
      f.rows.forEach((r, i) => {
        g.push({
          id: `${f.k}.${r.id}.pct`, n: `${p} ${r.l} %`, t: 'pct', w: 12, dist: f, fila: r,
          f: `IF(OR(COUNT(${hay})=0,N({${base}})<=0),"",N({${cs[i]}})/{${base}}*100)`,
          // sin fórmula cuando el informe se llenó en %
          sinF: (d) => (d[`${f.k}.modo`] || 'cant') === 'pct',
          // vacío = 0 si la tabla tiene datos (la misma regla que usa la app)
          v: (d, calc) => {
            const v = calc[`${f.k}.${r.id}.pct`];
            const hayAlgo = f.rows.some((q) => calc[`${f.k}.${q.id}.pct`] !== null && calc[`${f.k}.${q.id}.pct`] !== undefined);
            return v ?? (hayAlgo ? 0 : null);
          }
        });
        cant.push({ id: cs[i], n: `${p} ${r.l} cant.`, t: 'num', w: 11, v: (d, calc) => calc[cs[i]] ?? null });
        (f.extra || []).forEach((e) => g.push({ id: `${f.k}.${r.id}.${e.id}`, n: `${p} ${r.l}: ${e.l}`, t: 'num', extra: true, w: 13, v: (d) => num(d[`${f.k}.${r.id}.${e.id}`]) }));
      });
    } else if (f.type === 'counts') {
      const p = X.prefijos[f.k];
      f.rows.forEach((r) => g.push({ id: `${f.k}.${r.id}`, n: `${p} ${r.l} n° frutos`, t: 'int', w: 12, v: (d) => num(d[`${f.k}.${r.id}`]) }));
      const rg = `{${f.k}.${f.rows[0].id}:${f.k}.${f.rows[f.rows.length - 1].id}}`;
      f.rows.forEach((r) => g.push({ id: `${f.k}.${r.id}.pct`, n: `${p} ${r.l} %`, t: 'calc', fmt: '0.0', w: 12, f: `IF(OR({${f.k}.${r.id}}="",SUM(${rg})=0),"",{${f.k}.${r.id}}/SUM(${rg})*100)`, v: (d, calc) => calc[`${f.k}.${r.id}.pct`] ?? null }));
    } else if (f.type === 'readings') {
      g.push({ id: `${f.k}.avg`, n: `${n} promedio`, t: 'prom', w: 12, de: f.k, v: (d, calc) => calc[`${f.k}.avg`] });
      g.push({ id: f.k, n: `${n} lecturas`, t: 'lect', w: 22, v: (d) => lecturas(d[f.k]).map((v) => conComa(v)).join(' ; ') || null });
    } else if (f.type === 'photos') {
      g.push({ id: '_fotos', n: 'N° de fotos', t: 'info', fmt: '0', w: 9, v: (d) => (Array.isArray(d.fotos) ? d.fotos.length : 0) });
      g.push({ id: '_notas', n: 'Comentarios de las fotos', t: 'info', w: 26, v: (d) => (d.fotos || []).map((z) => z.nota).filter(Boolean).join(' · ') || null });
    } else if (f.type === 'signature') {
      g.push({ id: '_firma', n: 'Firmado', t: 'info', w: 9, v: (d) => (d[f.k] ? 'Sí' : 'No') });
    }
  }

  // la fecha va primero: es por lo que más se busca
  const rec = grupos[0].cols;
  rec.unshift(...rec.splice(rec.findIndex((c) => c.t === 'fecha'), 1));

  // Resultados (fórmulas: se recalculan si alguien corrige un dato en el Excel)
  const R = [];
  R.push({ id: '_mes', n: 'Mes', t: 'calc', w: 10, f: 'IF({fecha}="","",YEAR({fecha})&"-"&RIGHT("0"&MONTH({fecha}),2))', v: (d) => (isoASerial(d.fecha) === null ? null : d.fecha.slice(0, 7)) });
  for (const k of ['cond', 'calid']) {
    const f = campos(form).find((z) => z.k === k);
    const rg = `{${k}.${f.rows[0].id}.pct:${k}.${f.rows[f.rows.length - 1].id}.pct}`;
    R.push({ id: `${k}.total`, n: `${f.totalLabel} %`, t: 'calc', fmt: '0.0', fuerte: true, w: 12, f: `IF(COUNT(${rg})=0,"",SUM(${rg}))`, v: (d, calc) => calc[`${k}.total`] });
  }
  R.push({ id: '_export', n: 'Exportable %', t: 'calc', fmt: '0.0', fuerte: true, w: 12, f: `IF(AND({cond.total}="",{calid.total}=""),"",100-SUM(${X.noExportable.map((i) => `{${i}}`).join(',')}))`, v: (d, calc) => calc.exportable });
  if (T.EXPORTABLE_MIN) R.push({ id: '_estado', n: 'Estado del lote', t: 'calc', w: 13, f: `IF({_export}="","",IF(ROUND({_export},1)<${T.EXPORTABLE_MIN},"Objetado","Exportable"))`, v: (d, calc) => (calc.exportable === null ? null : calc.objetado ? 'Objetado' : 'Exportable') });
  for (const [g, nom] of [['cond', 'condición'], ['calid', 'calidad']]) {
    const tot = T.TOLERANCIAS[g].find((p) => p.total);
    const u = T.umbral(tot);
    const N = T.NIVELES[g];
    R.push({
      id: `_nivel.${g}`, n: `Nivel ${nom}`, t: 'calc', w: 9, centro: true,
      f: `IF({${g}.total}="","",IF(${regla(u.rojo, `ROUND({${g}.total},1)`)},"${N[2]}",${u.amarillo ? `IF(${regla(u.amarillo, `ROUND({${g}.total},1)`)},"${N[1]}","${N[0]}")` : `"${N[0]}"`}))`,
      v: (d, calc) => { const n = calc.tol[g].total.n; return n === null ? null : N[n]; }
    });
  }
  for (const [g, nom] of [['cond', 'condición'], ['calid', 'calidad']]) {
    const ps = T.TOLERANCIAS[g].filter((p) => !p.total);
    R.push({
      id: `_rojos.${g}`, n: `Parámetros de ${nom} en rojo`, t: 'calc', fmt: '0', w: 13,
      f: `IF({${g}.total}="","",${ps.map((p) => { const cs = colsDe(p, X).map((i) => `{${i}}`).join(','); const u = T.umbral(p).rojo; const e = `IF(${regla(u, `ROUND(SUM(${cs}),1)`)},1,0)`; return u[0] === '<' ? `IF(COUNT(${cs})=0,0,${e})` : e; }).join('+')})`,
      v: (d, calc) => (calc[`${g}.total`] === null ? null : calc.tol[g].items.filter((it) => !it.p.total && it.n === 2).length)
    });
  }

  const tec = [
    { id: '_resumen', n: 'En el Resumen', t: 'calc', fmt: '0', w: 11, resumen: true, v: () => 1 },
    { id: '_est', n: 'Estado', t: 'info', w: 13, v: (d, calc, r) => (r.status === 'finalizado' ? 'PDF generado' : 'Borrador') },
    { id: '_edit', n: 'Editado', t: 'info', fmt: 'dd-mm-yyyy hh:mm', w: 16, v: (d, calc, r) => tsASerial(r.updated) },
    { id: '_id', n: 'ID', t: 'info', w: 17, v: (d, calc, r) => r.id },
    { id: '_huella', n: 'Huella', t: 'info', w: 18, v: (d, calc, r) => `${huella(form, d)}.${(r.updated || 0).toString(36)}` }
  ];
  const extra = (X.valores || []).map((e) => ({ ...e, t: 'prom', w: 12 }));
  if (extra.length) gr(extra[0].grupo).push(...extra);

  const orden = [grupos[0], { n: 'Resultados', cols: R }, ...grupos.slice(1).filter((g) => g.cols.length), { n: 'Cantidades contadas (abrir con el + de arriba)', cols: cant, cerrado: true }, { n: 'Control (no modificar)', cols: tec }];
  const cols = orden.flatMap((g) => g.cols.map((c, i) => ({ ...c, g: g.n, primera: i === 0, cerrado: g.cerrado })));
  const vistos = new Set();
  cols.forEach((c) => { const k = norma(c.n); if (vistos.has(k)) throw new Error(`Columna repetida: ${c.n}`); vistos.add(k); });
  return cols;
}

const regla = ([op, n], e) => `${e}${op}${n}`;
/** Columnas de la base de las que sale un parámetro de la tabla de tolerancias. */
const colsDe = (p, X) => p.from.map((k) => (X.equivale?.[k] ? X.equivale[k] : k.endsWith('.total') ? k : `${k}.pct`));

/* ---------------------------- Conversión de valores ---------------------------- */

function isoASerial(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? serial(+m[1], +m[2], +m[3]) : null;
}
function hmASerial(s) {
  const m = /^(\d{1,2}):(\d{2})/.exec(s || '');
  return m ? (+m[1] * 60 + +m[2]) / 1440 : null;
}
function tsASerial(ts) {
  if (!ts) return null;
  const d = new Date(ts);
  return serial(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes());
}
const lecturas = (a) => (Array.isArray(a) ? a : []).map(num).filter((v) => v !== null);

/** Celda -> fecha ISO | null (vacía) | undefined (no se entiende) */
function aFecha(v, es1904) {
  if (vacio(v)) return null;
  if (typeof v === 'number') {
    const n = Math.floor(v + (es1904 ? 1462 : 0));
    return n > 20000 && n < 80000 ? new Date((n - 25569) * 86400000).toISOString().slice(0, 10) : undefined;
  }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  let p = m ? [+m[1], +m[2], +m[3]] : null;
  if (!p) { m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(s); if (m) p = [m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]]; }
  if (!p) return undefined;
  const t = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return t.getUTCMonth() === p[1] - 1 && t.getUTCDate() === p[2] ? t.toISOString().slice(0, 10) : undefined;
}
function aHora(v) {
  if (vacio(v)) return null;
  if (typeof v === 'number') {
    const m = Math.round((v % 1) * 1440) % 1440;
    return v >= 0 ? `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : undefined;
  }
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(v).trim());
  return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined;
}
const aNum = (v) => (vacio(v) ? null : num(String(v).replace(/%\s*$/, '')) ?? undefined);

/* ---------------------------- Forma canónica y huella ---------------------------- */
// Los datos de un informe reducidos a lo que viaja en el Excel, siempre escritos igual:
// sirve para comparar y para la huella. Dos informes iguales dan el mismo objeto aunque uno
// diga «8.50» y el otro «8,5».

function canonico(form, d) {
  const out = {};
  for (const f of campos(form)) {
    if (f.type === 'text' || f.type === 'textarea') out[f.k] = vacio(d[f.k]) ? null : String(d[f.k]).replace(/\r\n?/g, '\n').trim();
    else if (f.type === 'number') out[f.k] = vacio(d[f.k]) ? null : (num(d[f.k]) === null ? String(d[f.k]).trim() : red(num(d[f.k]), 6));
    else if (f.type === 'date') out[f.k] = isoASerial(d[f.k]) === null ? null : d[f.k];
    else if (f.type === 'time') out[f.k] = hmASerial(d[f.k]) === null ? null : d[f.k].slice(0, 5);
    else if (f.type === 'seg' || f.type === 'check3') out[f.k] = d[f.k] || null;
    else if (f.type === 'counts') f.rows.forEach((r) => { const v = num(d[`${f.k}.${r.id}`]); out[`${f.k}.${r.id}`] = v === null ? null : red(v, 6); });
    else if (f.type === 'readings') out[f.k] = lecturas(d[f.k]).map((v) => red(v, 6)).join(';') || null;
    else if (f.type === 'dist') {
      const pct = (d[`${f.k}.modo`] || 'cant') === 'pct';
      const vs = f.rows.map((r) => num(d[`${f.k}.${r.id}.${pct ? 'pct' : 'cant'}`]));
      const algo = vs.some((v) => v !== null);
      // en %, vacío = 0 (la tabla tiene datos); en cantidad se conserva el vacío
      out[f.k] = algo ? (pct ? 'p:' : 'c:') + vs.map((v) => (v === null ? (pct ? 0 : '') : red(v, pct ? 2 : 4))).join('|') : null;
      f.rows.forEach((r) => {
        if (r.otros) out[`${f.k}.${r.id}.nombre`] = vacio(d[`${f.k}.${r.id}.nombre`]) ? null : String(d[`${f.k}.${r.id}.nombre`]).trim();
        (f.extra || []).forEach((e) => { const v = num(d[`${f.k}.${r.id}.${e.id}`]); out[`${f.k}.${r.id}.${e.id}`] = v === null ? null : red(v, 6); });
      });
    }
  }
  return out;
}

/** Huella corta (cyrb53) de los datos. */
function huella(form, d) {
  const s = JSON.stringify(canonico(form, d));
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Copia de los datos, llevada a la versión actual del formulario (sin tocar lo guardado). */
function alDia(form, data) {
  const d = JSON.parse(JSON.stringify(data || {}));
  if (form.migrate) form.migrate(d);
  return d;
}

/* ---------------------------- Generar ---------------------------- */

const C = { verde: '357F52', verdeC: 'E3F0E8', oscuro: '1F2933', gris: '5F6B62', linea: 'D5DBD7', entrada: 'FFF8D6', sem: ['92D050', 'FFFF00', 'FF0000'] };
const FMT = { pct: '0.0', num: null, int: '0', prom: '0.0', fecha: 'dd-mm-yyyy', hora: 'hh:mm' };

/** Arma la base con los informes dados. Devuelve { blob, filename, n }. */
export function generarBase(form, records) {
  const X = form.excel;
  const T = form.tolerancias;
  const L = new Libro();
  const cols = columnas(form);
  const iC = (id) => { const i = cols.findIndex((c) => c.id === id); if (i < 0) throw new Error(`Base Excel: no existe la columna ${id}`); return i; };

  const recs = records.map((r) => {
    const d = alDia(form, r.data);
    const { calc, meta } = computeGeneric(form, d);
    form.compute(d, calc, meta);
    return { r, d, calc };
  }).sort((a, b) => String(b.d.fecha || '').localeCompare(String(a.d.fecha || '')) || String(a.d.productor || '').localeCompare(String(b.d.productor || ''), 'es') || (num(a.d.nMuestra) ?? 0) - (num(b.d.nMuestra) ?? 0));
  const filas = recs.map(({ r, d, calc }) => cols.map((c) => { const v = c.v(d, calc, r); return v === undefined || v === '' ? null : v; }));
  const n = filas.length;
  const fin = Math.max(MIN_FILAS, n + 2000);

  const hR = L.hoja('Resumen', { color: C.verde, lineas: false, apaisada: true });
  const hD = L.hoja('Dinámica lotes', { apaisada: true, color: '2F6FB0', lineas: false });
  const hF = L.hoja('Dinámica defectos', { apaisada: true, color: '2F6FB0', lineas: false });
  const hB = L.hoja('Base', { apaisada: true, color: 'E0A100', fijar: [F0, 2] });
  const hT = L.hoja('Tolerancias', { apaisada: true, color: '9AA5A0', lineas: false });
  const hI = L.hoja('Instrucciones', { apaisada: true, color: '9AA5A0', lineas: false });
  const hL = L.hoja('Listas', { oculta: true });

  const st = {
    titulo: L.estilo({ b: 1, sz: 16, color: C.verde }), sub: L.estilo({ color: C.gris }), h2: L.estilo({ b: 1, sz: 12, color: C.verde }),
    cab: L.estilo({ b: 1, color: 'FFFFFF', fill: C.verde, h: 'center', v: 'center', wrap: 1, borde: C.linea }), cabI: L.estilo({ b: 1, color: 'FFFFFF', fill: C.verde, v: 'center', wrap: 1, borde: C.linea }),
    txt: L.estilo({ borde: C.linea }), wrap: L.estilo({ borde: C.linea, wrap: 1, v: 'top' }), libre: L.estilo({ wrap: 1, v: 'top' }), libreB: L.estilo({ wrap: 1, v: 'top', b: 1 }),
    n1: L.estilo({ borde: C.linea, fmt: '0.0', h: 'right' }), n0: L.estilo({ borde: C.linea, fmt: '#,##0', h: 'right' }),
    totT: L.estilo({ b: 1, fill: C.verdeC, borde: C.linea }), tot1: L.estilo({ b: 1, fill: C.verdeC, borde: C.linea, fmt: '0.0', h: 'right' }), tot0: L.estilo({ b: 1, fill: C.verdeC, borde: C.linea, fmt: '#,##0', h: 'right' }),
    rot: L.estilo({ b: 1, color: C.gris, sz: 9 }), ent: L.estilo({ b: 1, fill: C.entrada, borde: 'E0A100' }), entF: L.estilo({ b: 1, fill: C.entrada, borde: 'E0A100', fmt: FMT.fecha, h: 'left' }),
    kR: L.estilo({ sz: 9, color: C.gris, fill: C.verdeC, h: 'center', wrap: 1, v: 'center' }), k1: L.estilo({ b: 1, sz: 16, color: C.verde, fill: C.verdeC, h: 'center', fmt: '0.0' }), k0: L.estilo({ b: 1, sz: 16, color: C.verde, fill: C.verdeC, h: 'center', fmt: '#,##0' })
  };

  /* --- Listas (oculta) --- */
  hL.pon(0, 0, MARCA);
  hL.pon(0, 1, form.id);
  hL.pon(0, 2, APP_VERSION);
  const unicos = (id) => {
    const m = new Map();
    filas.forEach((f) => { const v = f[iC(id)]; if (v !== null && !m.has(norma(v))) m.set(norma(v), String(v)); });
    return [...m.values()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  };
  const listas = {};
  X.filtros.forEach((id, j) => {
    const vs = unicos(id);
    hL.pon(1, j, cols[iC(id)].n);
    hL.pon(2, j, 'Todos');
    vs.forEach((v, i) => hL.pon(3 + i, j, v));
    listas[id] = { vs, todos: `Listas!${ref(2, j, true)}:${ref(2 + vs.length, j, true)}`, solo: vs.length ? `Listas!${ref(3, j, true)}:${ref(2 + vs.length, j, true)}` : '' };
  });

  /* --- Base --- */
  const est = (c) => ({ b: c.fuerte, fmt: c.fmt || FMT[c.t], h: c.centro || c.t === 'opc' ? 'center' : undefined, v: 'top' });
  const tonos = ['357F52', '2F6FB0', '7A5C99', '9A6A00', '2C7A7B', 'A2453B', '4A5A66', '6B7280'];
  let nG = -1;
  const cabeza = {};
  cols.forEach((c, j) => {
    if (c.primera) nG++;
    const tono = tonos[nG % tonos.length];
    hB.pon(0, j, c.primera ? c.g : '', L.estilo({ b: 1, color: 'FFFFFF', fill: tono, v: 'center' }));
    cabeza[tono] ??= L.estilo({ b: 1, color: 'FFFFFF', fill: tono, h: 'center', v: 'center', wrap: 1, borde: 'FFFFFF' });
    hB.pon(1, j, c.n, cabeza[tono]);
    hB.cols[j] = { w: c.w || 11, grupo: c.cerrado, oculta: c.cerrado, cerrada: j > 0 && c.primera && cols[j - 1].cerrado };
  });
  // con summaryRight="0" el botón «+» queda en la columna ANTERIOR al grupo cerrado
  const prim = cols.findIndex((c) => c.cerrado);
  if (prim > 0) hB.cols[prim - 1].cerrada = true;
  cols.forEach((c, j) => { if (hB.cols[j].cerrada && j !== prim - 1) hB.cols[j].cerrada = false; });
  hB.altos[0] = 18;
  hB.altos[1] = 54;

  // Resumen: celdas de los filtros (se usan en la fórmula de la columna «En el Resumen»)
  const fFil = 5;
  const celFil = {};
  X.filtros.forEach((id, j) => { celFil[id] = `Resumen!${ref(fFil, j, true)}`; });
  const cDes = `Resumen!${ref(fFil, X.filtros.length, true)}`;
  const cHas = `Resumen!${ref(fFil, X.filtros.length + 1, true)}`;
  cols[iC('_resumen')].f = `IF(AND(${X.filtros.map((id) => `OR(${celFil[id]}="Todos",${celFil[id]}="",{${id}}=${celFil[id]})`).join(',')},OR(${cDes}="",{fecha}>=${cDes}),OR(${cHas}="",AND({fecha}<>"",{fecha}<=${cHas}))),1,0)`;

  // {id} y {id:id} -> celda de la misma fila (en la hoja) o referencia de tabla (para filas nuevas)
  const enCelda = (f, r) => f.replace(/\{([^}:]+)(?::([^}]+))?\}/g, (_, a, b) => ref(r, iC(a)) + (b ? `:${ref(r, iC(b))}` : ''));
  const enTabla = (f) => f.replace(/\{([^}:]+)(?::([^}]+))?\}/g, (_, a, b) => (b ? `${TABLA}[[#This Row],[${cols[iC(a)].n}]:[${cols[iC(b)].n}]]` : `${TABLA}[[#This Row],[${cols[iC(a)].n}]]`));
  const estilos = cols.map((c) => L.estilo(est(c)));
  filas.forEach((f, i) => {
    const r = F0 + i;
    cols.forEach((c, j) => {
      const fx = c.f && !(c.sinF && c.sinF(recs[i].d)) ? enCelda(c.f, r) : null;
      hB.pon(r, j, f[j] ?? (fx ? '' : null), estilos[j], fx);
    });
  });
  const ultB = F0 + n - 1;
  hB.tabla(TABLA, 1, 0, ultB, cols.map((c) => ({ n: c.n, f: c.f ? enTabla(c.f) : null })), 'TableStyleLight1');
  hB.op.sinAvisos = `A1:${ref(fin, cols.length - 1)}`;

  const rango = (id, r2 = ultB) => `${ref(F0, iC(id))}:${ref(r2, iC(id))}`;
  // semáforo: el mismo de la app, en cada columna de defecto, los totales y el exportable
  const dx = [L.dxf({ fill: C.sem[0] }), L.dxf({ fill: C.sem[1], color: '3B3000' }), L.dxf({ fill: C.sem[2], color: 'FFFFFF', b: 1 })];
  for (const g of ['cond', 'calid']) {
    for (const p of T.TOLERANCIAS[g]) {
      const ids = colsDe(p, X);
      const u = T.umbral(p);
      const suma = `ROUND(SUM(${ids.map((i) => `$${ref(F0, iC(i))}`).join(',')}),1)`;
      for (const id of ids) {
        const yo = `$${ref(F0, iC(id))}`;
        const si = p.total || u.rojo[0] === '<' ? `ISNUMBER(${yo})` : `N(${yo})>0`;
        hB.condicion(rango(id), [
          { f: `AND(${si},${regla(u.rojo, suma)})`, dxf: dx[2] },
          ...(u.amarillo ? [{ f: `AND(${si},${regla(u.amarillo, suma)})`, dxf: dx[1] }] : []),
          { f: si, dxf: dx[0] }
        ]);
      }
    }
    const nv = `$${ref(F0, iC(`_nivel.${g}`))}`;
    hB.condicion(rango(`_nivel.${g}`), [2, 1, 0].map((k) => ({ f: `${nv}="${T.NIVELES[g][k]}"`, dxf: dx[k] })));
  }
  if (T.EXPORTABLE_MIN) hB.condicion(`${rango('_export')} ${rango('_estado')}`, [{ f: `$${ref(F0, iC('_estado'))}="Objetado"`, dxf: dx[2] }]);
  cols.filter((c) => c.op).forEach((c) => hB.lista(rango(c.id, fin), `"${c.op.map((o) => o.l).join(',')}"`));
  X.filtros.forEach((id) => { if (listas[id].solo) hB.lista(rango(id, fin), listas[id].solo, true); });

  /* --- Resumen --- */
  const B = (id) => `Base!${ref(F0, iC(id), true)}:${ref(fin, iC(id), true)}`;
  const FL = `${B('_resumen')},1`;
  const j = (id) => iC(id);
  const promedio = (fs, id) => { const ns = fs.map((f) => f[j(id)]).filter((v) => typeof v === 'number'); return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : '–'; };
  const suma = (fs, id) => fs.reduce((a, f) => a + (typeof f[j(id)] === 'number' ? f[j(id)] : 0), 0);
  const fxProm = (id, extra = '') => `IFERROR(AVERAGEIFS(${B(id)},${FL}${extra}),"–")`;

  hR.pon(0, 0, `${form.title} — Resumen`, st.titulo);
  hR.altos[0] = 26;
  hR.pon(1, 0, `Base generada el ${fechaHoraCL(Date.now())} con ${plural(n, 'informe', 'informes')}. Todo se recalcula con la hoja Base y con los filtros amarillos.`, st.sub);
  hR.pon(3, 0, 'Filtros: elige en las celdas amarillas (deja «Todos» o la fecha vacía para no filtrar)', st.h2);
  X.filtros.forEach((id, k) => {
    hR.pon(fFil - 1, k, cols[iC(id)].n, st.rot);
    hR.pon(fFil, k, 'Todos', st.ent);
    hR.lista(ref(fFil, k), listas[id].todos);
  });
  ['Desde (fecha)', 'Hasta (fecha)'].forEach((t, k) => { hR.pon(fFil - 1, X.filtros.length + k, t, st.rot); hR.pon(fFil, X.filtros.length + k, null, st.entF); });
  hR.altos[fFil] = 20;

  const kpis = [
    ['Informes', `COUNTIFS(${FL})`, n, st.k0],
    ['Exportable % (promedio)', fxProm('_export'), promedio(filas, '_export'), st.k1],
    ['Total condición % (promedio)', fxProm('cond.total'), promedio(filas, 'cond.total'), st.k1],
    ['Total calidad % (promedio)', fxProm('calid.total'), promedio(filas, 'calid.total'), st.k1],
    ...(T.EXPORTABLE_MIN ? [[`Lotes objetados (exportable < ${T.EXPORTABLE_MIN} %)`, `COUNTIFS(${FL},${B('_estado')},"Objetado")`, filas.filter((f) => f[j('_estado')] === 'Objetado').length, st.k0]] : []),
    ['Kilos', `SUMIFS(${B('pesoNeto')},${FL})`, suma(filas, 'pesoNeto'), st.k0],
    ['Brix (promedio)', fxProm(X.brix), promedio(filas, X.brix), st.k1]
  ];
  kpis.forEach(([t, f, v, s], k) => { hR.pon(7, k, t, st.kR); hR.pon(8, k, v, s, f); });
  hR.altos[7] = 30;
  hR.altos[8] = 28;

  let r = 10;
  const metr = [['Informes', null], ['Exportable %', '_export'], ['Condición %', 'cond.total'], ['Calidad %', 'calid.total'], ...(T.EXPORTABLE_MIN ? [['Objetados', 'obj']] : []), ['Kilos', 'kg']];
  const linea = (titulo, crit, fs, t) => {
    hR.pon(r, 0, titulo, t ? st.totT : st.txt);
    metr.forEach(([, id], k) => {
      let f; let v; let s = t ? st.tot0 : st.n0;
      if (id === null) { f = `COUNTIFS(${FL}${crit})`; v = fs.length; }
      else if (id === 'obj') { f = `COUNTIFS(${FL}${crit},${B('_estado')},"Objetado")`; v = fs.filter((z) => z[j('_estado')] === 'Objetado').length; }
      else if (id === 'kg') { f = `SUMIFS(${B('pesoNeto')},${FL}${crit})`; v = suma(fs, 'pesoNeto'); }
      else { f = fxProm(id, crit); v = promedio(fs, id); s = t ? st.tot1 : st.n1; }
      hR.pon(r, 1 + k, v, s, f);
    });
    r++;
  };
  for (const id of X.resumenPor) {
    const cn = cols[iC(id)].n;
    hR.pon(r++, 0, `Por ${cn.toLowerCase()}`, st.h2);
    hR.pon(r, 0, cn, st.cabI);
    metr.forEach(([t], k) => hR.pon(r, 1 + k, t, st.cab));
    r++;
    const ini = r;
    const vs = id === '_mes' ? [...new Set(filas.map((f) => f[j('_mes')]).filter(Boolean))].sort().reverse() : listas[id]?.vs || unicos(id);
    vs.forEach((v) => linea(v, `,${B(id)},$A${r + 1}`, filas.filter((f) => f[j(id)] !== null && norma(f[j(id)]) === norma(v)), false));
    const sin = filas.filter((f) => f[j(id)] === null);
    if (sin.length) linea(`(sin ${cn.toLowerCase()})`, `,${B(id)},""`, sin, false);
    if (r > ini) hR.barras(`${ref(ini, 2)}:${ref(r - 1, 2)}`, 'A9D3B9');
    linea('Total', '', filas, true);
    r++;
  }

  hR.pon(r++, 0, 'Defectos: promedio de los informes filtrados', st.h2);
  ['Defecto', 'Tipo', 'Promedio %', 'Informes con el defecto', '% de los informes', 'Fuera de tolerancia si', 'Informes fuera de tolerancia'].forEach((t, k) => hR.pon(r, k, t, k ? st.cab : st.cabI));
  hR.altos[r++] = 30;
  const iniD = r;
  const defectos = cols.filter((c) => c.dist && (c.dist.k === 'cond' || c.dist.k === 'calid'));
  defectos.forEach((c) => {
    const g = c.dist.k;
    const p = T.TOLERANCIAS[g].find((q) => !q.total && colsDe(q, X).includes(c.id));
    const solo = p && colsDe(p, X).length === 1;
    const con = filas.filter((f) => f[j(c.id)] > 0).length;
    const eval_ = filas.filter((f) => f[j(c.id)] !== null).length;
    const cc = `COUNTIFS(${FL},${B(c.id)},">0")`;
    hR.pon(r, 0, c.fila.l, st.txt);
    hR.pon(r, 1, g === 'cond' ? 'Condición' : 'Calidad', st.txt);
    hR.pon(r, 2, promedio(filas, c.id), st.n1, fxProm(c.id));
    hR.pon(r, 3, con, st.n0, cc);
    hR.pon(r, 4, eval_ ? (con / eval_) * 100 : '–', st.n1, `IFERROR(${cc}/COUNTIFS(${FL},${B(c.id)},">=0")*100,"–")`);
    if (p) {
      const u = T.umbral(p).rojo;
      hR.pon(r, 5, `${T.rangos(p)[2] === 'Presente' ? '> 0' : T.rangos(p)[2]} %${solo ? '' : ' (sumado con otros)'}`, st.txt);
      // valor redondeado a 1 decimal, igual que la app: > x  equivale a  >= x + 0,05
      if (solo) hR.pon(r, 6, filas.filter((f) => typeof f[j(c.id)] === 'number' && red(f[j(c.id)], 1) > u[1]).length, st.n0, `COUNTIFS(${FL},${B(c.id)},">="&${red(u[1] + 0.05, 2)})`);
      else hR.pon(r, 6, '–', st.n0);
    } else { hR.pon(r, 5, 'Sin tope en la tabla', st.txt); hR.pon(r, 6, '–', st.n0); }
    r++;
  });
  hR.barras(`${ref(iniD, 2)}:${ref(r - 1, 2)}`, 'F2B8B0');
  hR.cols = [{ w: 34 }, { w: 17 }, { w: 17 }, { w: 17 }, { w: 17 }, { w: 24 }, { w: 17 }];

  /* --- Tablas dinámicas --- */
  const dim = new Set([...X.filtros, ...X.resumenPor, ...(X.dimensiones || []), '_mes', '_est', ...(T.EXPORTABLE_MIN ? ['_estado'] : [])]);
  const cache = cacheDinamica(L, TABLA, cols.map((c) => ({ n: c.n, tipo: c.t, eje: dim.has(c.id) })), filas);
  const N = (id) => cols[iC(id)].n;
  const eDin = {
    tema: 'PivotStyleMedium4', cab: L.estilo({ b: 1, fill: C.verdeC, borde: C.linea }), fila: L.estilo({ b: 1 }), sub: L.estilo({ sangria: 1 }), total: L.estilo({ b: 1, fill: C.verdeC }),
    filtro: L.estilo({ b: 1 }), filtroV: L.estilo({ fill: C.entrada }), num: (f) => L.estilo({ fmt: f }), numT: (f) => L.estilo({ fmt: f, b: 1, fill: C.verdeC })
  };
  const valores = [
    { campo: N('_id'), n: 'N° de informes', op: 'count', fmt: '0' }, { campo: N('_export'), n: 'Exportable (prom.)', op: 'average', fmt: '0.0' },
    { campo: N('cond.total'), n: 'Condición (prom.)', op: 'average', fmt: '0.0' }, { campo: N('calid.total'), n: 'Calidad (prom.)', op: 'average', fmt: '0.0' },
    { campo: N('pesoNeto'), n: 'Suma de kilos', op: 'sum', fmt: '#,##0' }
  ];
  const pagA = X.paginas.map(N);
  hD.pon(0, 0, 'Tablas dinámicas por lote', st.titulo);
  hD.pon(1, 0, 'Son tablas dinámicas de Excel: arrastra campos, filtra o cambia los cálculos. Si agregas o corriges datos en la hoja Base: Datos → Actualizar todo.', st.sub);
  dinamica(hD, cache, { nombre: 'PorProductor', r: 3, c: 0, filtros: pagA, filas: [N('productor'), N('variedad')], titulo: 'Productor / variedad', valores }, eDin);
  dinamica(hD, cache, { nombre: 'PorMes', r: 3, c: 7, filtros: [N('productor'), ...X.paginas.filter((id) => id !== '_mes').map(N)], filas: [N('_mes'), N('variedad')], titulo: 'Mes / variedad', valores }, eDin);
  hD.cols = [30, 17, 18, 17, 16, 15, 4, 24, 17, 18, 17, 16, 15].map((w) => ({ w }));
  hF.pon(0, 0, 'Defectos por variedad (promedio %)', st.titulo);
  hF.pon(1, 0, 'Tabla dinámica de Excel: cambia «Variedad» por otro campo para comparar productores, campos o meses.', st.sub);
  dinamica(hF, cache, { nombre: 'Defectos', r: 3, c: 0, filtros: [N('productor'), ...pagA], filas: [], columna: N('variedad'), valores: [...['cond.total', 'calid.total'].map((id) => ({ campo: N(id), n: id === 'cond.total' ? 'TOTAL CONDICIÓN' : 'TOTAL CALIDAD', op: 'average', fmt: '0.0' })), ...defectos.map((c) => ({ campo: c.n, n: c.n.replace(/ %$/, ''), op: 'average', fmt: '0.0' }))] }, eDin);
  hF.cols = [{ w: 48 }, ...Array.from({ length: 30 }, () => ({ w: 15 }))];

  /* --- Tolerancias --- */
  hT.pon(0, 0, `Tolerancias vigentes — ${form.title}`, st.titulo);
  hT.pon(1, 0, `Con esta tabla se pinta el semáforo de la hoja Base. ${T.FUENTE || T.titulo || 'Tolerancias Bulk directo de huerto'}. Los rangos se corrigen en la app, no en este archivo.`, st.sub);
  ['Grupo', 'Parámetro', 'Verde', 'Amarillo', 'Rojo', 'Columnas de la base que suman'].forEach((t, k) => hT.pon(3, k, t, st.cabI));
  let rt = 4;
  for (const g of ['cond', 'calid']) {
    for (const p of T.TOLERANCIAS[g]) {
      const rg = T.rangos(p);
      [g === 'cond' ? 'Condición' : 'Calidad', p.l, rg[0], rg[1] || '–', rg[2], colsDe(p, X).map(N).join(' + ')].forEach((v, k) => hT.pon(rt, k, v, k >= 2 && k <= 4 ? L.estilo({ borde: C.linea, h: 'center', v: 'top', fill: C.sem[k - 2], color: k === 4 ? 'FFFFFF' : C.oscuro }) : st.wrap));
      rt++;
    }
  }
  rt++;
  [T.aviso, ...(T.notas || [])].filter(Boolean).forEach((t) => { hT.pon(rt, 0, t, st.libre); hT.unir(rt, 0, rt, 5); hT.altos[rt] = 15 * Math.ceil(t.length / 125) + 4; rt++; });
  hT.cols = [{ w: 12 }, { w: 40 }, { w: 15 }, { w: 15 }, { w: 15 }, { w: 60 }];

  /* --- Instrucciones --- */
  hI.pon(0, 0, 'Cómo usar esta base', st.titulo);
  const pasos = [
    ['Qué es', 'La hoja «Base» tiene una fila por informe, con todos los datos menos las fotos y la firma. Se puede filtrar, ordenar, corregir y compartir.'],
    ['Si se abre en «Vista protegida»', 'Toca «Habilitar edición»: ahí se activan las fórmulas, los filtros del Resumen y las tablas dinámicas.'],
    ['Corregir un dato', 'Escribe encima en la hoja Base. Los totales, el exportable y los colores se recalculan solos. No cambies los encabezados: la app reconoce cada columna por su nombre (el orden no importa).'],
    ['Porcentajes y cantidades', 'Si el informe se llenó en cantidad, el % es una fórmula sobre las cantidades (columnas plegadas a la derecha: ábrelas con el «+» de arriba). Si escribes un % encima de la fórmula, manda el %.'],
    ['Lecturas (Brix, firmeza, temperatura)', 'Van juntas en una celda, separadas por punto y coma: 12,5 ; 13 ; 12,8. El promedio de al lado no cambia en el Excel: lo recalcula la app al importar.'],
    ['Agregar un informe', 'Escribe en la primera fila vacía bajo la tabla y deja vacíos ID y Huella: la app crea un informe nuevo al importar.'],
    ['Juntar informes de varios teléfonos', 'Opción 1: importa en un teléfono los Excel de los demás y descarga la base otra vez. Opción 2: copia las filas de un archivo y pégalas al final de la tabla del otro.'],
    ['Volver a la app', 'En la lista del formulario, «Importar desde Excel». Actualiza los informes que ya están (los reconoce por el ID) y crea los que faltan. Nunca borra: quitar una fila aquí no elimina el informe del teléfono. Las fotos y la firma quedan como estaban.'],
    ['Tablas dinámicas', 'Se actualizan al abrir el archivo. Si cambias datos con el archivo abierto: Datos → Actualizar todo.'],
    ['Columnas de «Control»', 'No las modifiques: con ellas la app sabe qué informe es cada fila y si cambió.'],
    ['Columnas tuyas', 'Puedes agregarlas al final para tus análisis, pero la app no las guarda y no salen en la próxima descarga.']
  ];
  pasos.forEach(([a, b], k) => { hI.pon(2 + k, 0, a, st.libreB); hI.pon(2 + k, 1, b, st.libre); hI.altos[2 + k] = 15 * Math.ceil(b.length / 98) + 6; });
  hI.pon(3 + pasos.length, 0, `Formularios Merex v${APP_VERSION}`, st.sub);
  hI.cols = [{ w: 36 }, { w: 105 }];

  const bytes = L.bytes({ titulo: `Base ${form.title}`, creador: `Formularios Merex v${APP_VERSION}` });
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  return { blob, filename: `Base_${safeName(form.title.replace(/^Informecampo\s+/i, ''))}_${todayISO()}.xlsx`, n };
}

/* ---------------------------- Importar ---------------------------- */

/** Busca la tabla de la base en el libro. Devuelve { form, filas: [{ n, cel: Map(id -> valor) }], extras }. */
function encontrar(libro, forms) {
  let marca = null;
  libro.hojas.forEach((h) => { const f = h.filas.get(0); if (f && f.get(0) === MARCA) marca = f.get(1); });
  let mejor = null;
  for (const form of forms) {
    if (!form.excel) continue;
    const cols = columnas(form);
    const porNombre = new Map(cols.map((c) => [norma(c.n), c]));
    for (const h of libro.hojas) {
      for (const [r, m] of h.filas) {
        if (r > 15) break;
        const mapa = new Map();
        const extras = [];
        m.forEach((v, c) => {
          if (typeof v !== 'string') return;
          const k = porNombre.get(norma(v));
          if (k && ![...mapa.values()].includes(k)) mapa.set(c, k);
          else extras.push(v.trim());
        });
        const puntos = mapa.size + (marca === form.id ? 0.5 : 0);
        if (mapa.size >= 5 && (!mejor || puntos > mejor.puntos)) mejor = { puntos, form, hoja: h, r, mapa, extras };
      }
    }
  }
  return mejor;
}

/** Pasa una fila del Excel a cambios sobre los datos `d`. Devuelve cuántos campos cambió. */
function aplicarFila(form, d, cel, cols, es1904, avisar) {
  const tiene = (id) => cols.has(id);
  const val = (id) => cel.get(id);
  const antes = canonico(form, d);
  let n = 0;
  const cambia = (k, canon, escribir) => { if ((antes[k] ?? null) !== (canon ?? null)) { escribir(); n++; } };
  const malo = (id, v) => avisar(`${cols.get(id).n}: no se entiende «${v && v.error ? v.error : v}»; se dejó como estaba.`);
  const numero = (id) => { const v = val(id); const x = v && v.error ? undefined : aNum(v); if (x === undefined) malo(id, v); return x; };

  for (const f of campos(form)) {
    const k = f.k;
    if (f.type === 'text' || f.type === 'textarea') {
      if (!tiene(k)) continue;
      const v = val(k);
      if (v && v.error) { malo(k, v); continue; }
      const s = vacio(v) ? null : (typeof v === 'number' ? conComaSiDecimal(v) : String(v)).replace(/\r\n?/g, '\n').trim();
      cambia(k, s, () => { d[k] = s ?? ''; });
    } else if (f.type === 'number') {
      if (!tiene(k)) continue;
      const crudo = val(k);
      // un texto que ya venía así del teléfono no es un error del Excel
      if (typeof crudo === 'string' && crudo.trim() === antes[k]) continue;
      const v = numero(k);
      if (v !== undefined) cambia(k, v === null ? null : red(v, 6), () => { d[k] = v === null ? '' : conComa(red(v, 6)); });
    } else if (f.type === 'date' || f.type === 'time') {
      if (!tiene(k)) continue;
      const v = f.type === 'date' ? aFecha(val(k), es1904) : aHora(val(k));
      if (v === undefined) malo(k, val(k)); else cambia(k, v, () => { d[k] = v ?? ''; });
    } else if (f.type === 'seg' || f.type === 'check3') {
      if (!tiene(k)) continue;
      const v = val(k);
      const o = vacio(v) ? null : cols.get(k).op.find((q) => norma(q.l) === norma(v) || norma(q.v) === norma(v));
      if (o === undefined) malo(k, v); else cambia(k, o ? o.v : null, () => { d[k] = o ? o.v : ''; });
    } else if (f.type === 'counts') {
      f.rows.forEach((r) => {
        const id = `${k}.${r.id}`;
        if (!tiene(id)) return;
        const v = numero(id);
        if (v !== undefined) cambia(id, v === null ? null : red(v, 6), () => { d[id] = v === null ? '' : conComa(red(v, 6)); });
      });
    } else if (f.type === 'readings') {
      const vP = tiene(`${k}.avg`) ? aNum(val(`${k}.avg`)) : null;
      let vs = null;
      if (tiene(k)) {
        const v = val(k);
        const partes = vacio(v) ? [] : typeof v === 'number' ? [v] : String(v).split(/[;\n/|]+/).map((s) => s.trim()).filter(Boolean);
        vs = partes.map((s) => aNum(s));
        if (vs.includes(undefined) || vs.includes(null)) { malo(k, v); continue; }
      }
      // fila escrita a mano con solo el promedio: vale como una lectura
      if ((!vs || !vs.length) && typeof vP === 'number' && !antes[k]) vs = [vP];
      if (vs === null) continue;
      const canon = vs.map((v) => red(v, 6)).join(';') || null;
      if (vs.length && typeof vP === 'number' && canon === antes[k]) {
        const pr = vs.reduce((a, b) => a + b, 0) / vs.length;
        if (Math.abs(pr - vP) > 0.051) avisar(`${cols.get(`${k}.avg`).n}: dice ${fmt(vP, 2)}, pero las lecturas dan ${fmt(pr, 2)}; se usan las lecturas.`);
      }
      cambia(k, canon, () => { d[k] = vs.length ? vs.map((v) => conComa(red(v, 6))) : ['']; });
    } else if (f.type === 'dist') {
      f.rows.forEach((r) => {
        const idN = `${k}.${r.id}.nombre`;
        if (r.otros && tiene(idN)) { const v = val(idN); const s = vacio(v) || v.error ? null : String(v).trim(); cambia(idN, s, () => { d[idN] = s ?? ''; }); }
        (f.extra || []).forEach((e) => { const id = `${k}.${r.id}.${e.id}`; if (!tiene(id)) return; const v = numero(id); if (v !== undefined) cambia(id, v === null ? null : red(v, 6), () => { d[id] = v === null ? '' : conComa(red(v, 6)); }); });
      });
      const ids = (s) => f.rows.map((r) => `${k}.${r.id}.${s}`);
      const hayP = ids('pct').some(tiene);
      const hayC = ids('cant').some(tiene);
      if (!hayP && !hayC) continue;
      let mal = false;
      const lee = (s) => ids(s).map((id) => { if (!tiene(id)) return null; const v = numero(id); if (v === undefined) mal = true; return v ?? null; });
      const P = lee('pct');
      const Q = lee('cant');
      if (mal) continue; // ya se avisó; la tabla queda como estaba
      const M = num(d[f.base || 'muestra']);
      const algoP = P.some((v) => v !== null);
      const algoQ = Q.some((v) => v !== null);
      let modo = algoQ ? 'cant' : 'pct';
      if (algoQ && algoP && M > 0) {
        const dif = f.rows.filter((r, i) => Math.abs((P[i] ?? 0) - ((Q[i] ?? 0) / M) * 100) > 0.06);
        if (dif.length) {
          modo = 'pct';
          avisar(`${form.excel.prefijos[k]} ${dif.map((r) => r.l).slice(0, 3).join(', ')}${dif.length > 3 ? '…' : ''}: el % no cuadra con la cantidad; se usa el %.`);
        }
      }
      const canon = !algoP && !algoQ ? null : modo === 'pct' ? 'p:' + P.map((v) => red(v ?? 0, 2)).join('|') : 'c:' + Q.map((v) => (v === null ? '' : red(v, 4))).join('|');
      cambia(k, canon, () => {
        if (canon) d[`${k}.modo`] = modo;
        f.rows.forEach((r, i) => {
          d[`${k}.${r.id}.pct`] = modo === 'pct' && P[i] !== null ? conComa(red(P[i], 2)) : '';
          d[`${k}.${r.id}.cant`] = modo === 'cant' && Q[i] !== null ? conComa(red(Q[i], 4)) : '';
        });
      });
    }
  }
  return n;
}
const conComaSiDecimal = (v) => (Number.isInteger(v) ? String(v) : conComa(red(v, 6)));

/**
 * Lee el Excel y calcula qué pasaría, SIN guardar nada.
 * Devuelve { form, nuevos, cambiados, conflictos, iguales, masNuevos, avisos, extras }.
 */
export async function planImportar(file, forms, getRecord) {
  const libro = await leerXlsx(file);
  const e = encontrar(libro, forms);
  if (!e) throw new Error('No se encontró la tabla de informes en este Excel. Usa un archivo hecho con «Descargar base en Excel» y no cambies los encabezados de la hoja Base.');
  const { form } = e;
  const cols = new Map([...e.mapa.values()].map((c) => [c.id, c]));
  const plan = { form, nuevos: [], cambiados: [], conflictos: [], iguales: 0, masNuevos: 0, avisos: [], extras: e.extras };
  const entrada = [...cols.values()].filter((c) => !['calc', 'info', 'prom'].includes(c.t));
  const vistos = new Map();

  for (const [r, m] of [...e.hoja.filas].sort((a, b) => a[0] - b[0])) {
    if (r <= e.r) continue;
    const cel = new Map();
    m.forEach((v, c) => { const k = e.mapa.get(c); if (k) cel.set(k.id, v); });
    // fila vacía (o solo con fórmulas arrastradas): no es un informe
    if (!entrada.some((c) => !vacio(cel.get(c.id)) && !(c.t === 'pct' && cel.get(c.id) === 0))) continue;
    let nombre = `Fila ${r + 1}`;
    if (!vacio(cel.get('productor'))) nombre += ` (${cel.get('productor')})`;
    const avisos = [];
    const avisar = (t) => { if (!avisos.includes(t)) avisos.push(t); };

    let id = vacio(cel.get('_id')) ? '' : String(cel.get('_id')).trim();
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(id)) id = '';
    const [hExp, tExp] = String(cel.get('_huella') || '').split('.');

    // los datos de la fila, solos (sin mirar el teléfono)
    const base = form.newData({ inspector: '' });
    const unidad = base.unidad;
    campos(form).forEach((f) => { if (['date', 'time', 'text', 'number', 'seg'].includes(f.type)) base[f.k] = ''; });
    const solo = JSON.parse(JSON.stringify(base));
    aplicarFila(form, solo, cel, cols, libro.es1904, avisar);
    const hFila = huella(form, solo);
    if (vacio(solo.unidad)) solo.unidad = unidad; // fila escrita a mano sin unidad: la de siempre

    if (id && vistos.has(id)) {
      if (vistos.get(id) === hFila) continue; // la misma fila pegada dos veces
      plan.avisos.push(`${nombre}: repite el ID de otra fila; entra como informe nuevo.`);
      id = '';
    } else if (id) vistos.set(id, hFila);

    let rec = id ? getRecord(id) : null;
    if (rec && rec.form !== form.id) { rec = null; id = ''; }
    const editadaEnExcel = hFila !== hExp;
    const tFila = parseInt(tExp, 36) || 0;

    if (!rec) {
      plan.nuevos.push({ rec: { id: id || uid() + plan.nuevos.length.toString(36), form: form.id, v: 1, created: Date.now(), status: norma(cel.get('_est')) === 'pdf generado' ? 'finalizado' : 'borrador', section: 0, importado: Date.now(), data: solo }, updated: !editadaEnExcel && tFila ? tFila : 0 });
    } else {
      const viejo = alDia(form, rec.data);
      const hTel = huella(form, viejo);
      const d = JSON.parse(JSON.stringify(viejo));
      avisos.length = 0; // valen los avisos contra lo que ya tiene el teléfono
      const n = aplicarFila(form, d, cel, cols, libro.es1904, avisar);
      const item = { rec: { ...rec, data: d }, campos: n, nombre: form.recordTitle(d), updated: !editadaEnExcel && tFila ? tFila : 0 };
      if (!n) plan.iguales++;
      else if (hTel === hExp) plan.cambiados.push(item);            // el teléfono está como al exportar
      else if (editadaEnExcel) plan.conflictos.push(item);          // cambió en los dos lados
      else if (tFila > (rec.updated || 0)) plan.cambiados.push(item); // el Excel trae una versión más nueva
      else plan.masNuevos++;                                        // el teléfono tiene la más nueva
    }
    avisos.forEach((t) => plan.avisos.push(`${nombre}. ${t}`));
  }
  if (!plan.nuevos.length && !plan.cambiados.length && !plan.conflictos.length && !plan.iguales && !plan.masNuevos) throw new Error('La hoja Base de este Excel no tiene informes.');
  return plan;
}

/** Guarda lo que decidió el plan. Devuelve { ok, fallos }. */
export function aplicarPlan(plan, conConflictos, saveRecord) {
  let ok = 0;
  let fallos = 0;
  for (const it of [...plan.nuevos, ...plan.cambiados, ...(conConflictos ? plan.conflictos : [])]) {
    if (saveRecord(it.rec, it.updated ? { updated: it.updated } : undefined)) ok++; else fallos++;
  }
  return { ok, fallos };
}
