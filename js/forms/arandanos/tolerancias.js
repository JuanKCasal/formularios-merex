// Tolerancias "Bulk Directo de Huerto" para arándanos (tabla de Francisca Bastías,
// QC Merex, correo «Calidad» del 28-11-2026).
//
// Cada parámetro toma su valor (%) de una o más filas del formulario (`from`).
// Clasificación, con el valor redondeado a 1 decimal (igual que se muestra):
//   valor <= a  -> nivel 0 (A / 1, verde)
//   valor <= b  -> nivel 1 (B / 2, amarillo)
//   valor >  b  -> nivel 2 (C / 3, rojo)
// pres: true   -> "Ausente / Ausente / Presente": cualquier valor > 0 es rojo.
// min: n       -> "> n / – / < n" (Brix): bajo n es rojo.
//
// Para corregir un rango o una equivalencia, basta con editar este archivo.
//
// v1.3.0 (Norma MX-MC-01): pudrición blanda y micelio van en filas separadas (los dos
// "Ausente / Presente", como el parámetro único de antes); la herida abierta cicatrizada
// pasó a condición, pero para este semáforo sigue sumando en «Russet y cicatrices»;
// la fruta colapsada suma en «Exudación / colapsado»; el pre-calibre se lee de la tabla
// de calibres. Además está TERMINADO: la Tabla 9 de la norma (producto terminado), que
// solo informa «cumple / no cumple» al lado del semáforo; no lo reemplaza.

export const NIVELES = {
  cond: ['A', 'B', 'C'],
  calid: ['1', '2', '3']
};

export const TOLERANCIAS = {
  cond: [
    { id: 'pudricion', l: 'Pudrición blanda', from: ['cond.pudricion'], pres: true },
    { id: 'micelio', l: 'Micelio', from: ['cond.micelio'], pres: true },
    { id: 'partidura', l: 'Partidura', from: ['cond.partidura'], a: 0, b: 3, txt: ['0', '0,1 – 3', '> 3'] },
    { id: 'blanda', l: 'Fruta blanda', from: ['cond.frutaBlanda'], a: 2.9, b: 6, txt: ['0 – 2,9', '3 – 6', '> 6'] },
    { id: 'machucon', l: 'Machucón', from: ['cond.machucon'], a: 2.9, b: 4, txt: ['0 – 2,9', '3 – 4', '> 4'] },
    { id: 'herida', l: 'Herida abierta', from: ['cond.heridaAbierta'], pres: true },
    { id: 'desgarro', l: 'Desgarro pedicelar', from: ['cond.desgarro'], a: 2.9, b: 5, txt: ['0 – 2,9', '3 – 5', '> 5'] },
    { id: 'deshidratacion', l: 'Deshidratación', from: ['cond.deshidratacion'], a: 2.9, b: 6, txt: ['0 – 2,9', '3 – 6', '> 6'] },
    { id: 'exudacion', l: 'Exudación / colapsado', from: ['cond.exudacion', 'cond.colapsada'], pres: true },
    { id: 'sobreMadura', l: 'Fruta sobre madura', from: ['cond.sobreMadura'], a: 0.9, b: 3, txt: ['0 – 0,9', '1 – 3', '> 3'] },
    { id: 'total', l: 'TOTAL CONDICIÓN', from: ['cond.total'], a: 4.9, b: 10, txt: ['0 – 4,9', '5 – 10', '> 10'], total: true },
    { id: 'oxidada', l: 'Frutos pulpa oxidada', from: ['oxid.pulpaOxidada'], a: 30, b: 50, txt: ['0 – 30', '30,1 – 50', '> 50'] }
  ],
  calid: [
    { id: 'polvo', l: 'Polvo / tierra', from: ['calid.tierra'], pres: true },
    { id: 'contaminacion', l: 'Contaminación / residuos / elem. extraños', from: ['calid.contaminacion'], pres: true },
    { id: 'insectos', l: 'Insectos', from: ['calid.insectos'], pres: true },
    { id: 'rojos', l: 'Frutos rojos', from: ['calid.rojos'], a: 2.9, b: 8, txt: ['0 – 2,9', '3 – 8', '> 8'] },
    { id: 'verdes', l: 'Frutos verdes', from: ['calid.verdes'], a: 0.9, b: 4, txt: ['0 – 0,9', '1 – 4', '> 4'] },
    { id: 'russet', l: 'Russet y cicatrices', from: ['calid.russet', 'cond.heridaCicatrizada'], a: 3.9, b: 8, txt: ['0 – 3,9', '4 – 8', '> 8'] },
    { id: 'pedicelo', l: 'Pedicelo', from: ['calid.pedicelo'], a: 3.9, b: 8, txt: ['0 – 3,9', '4 – 8', '> 8'] },
    { id: 'preCalibre', l: 'Pre-calibre', from: ['calibre.preCalibre'], a: 1.9, b: 5, txt: ['0 – 1,9', '2 – 5', '> 5'] },
    { id: 'restoFloral', l: 'Resto floral', from: ['calid.restoFloral'], a: 3.9, b: 11, txt: ['0 – 3,9', '4 – 11', '> 11'] },
    { id: 'brix', l: 'Grados Brix (promedio)', from: ['brix'], min: 8, unit: '°Bx', txt: ['> 8 °Bx', '', '< 8 °Bx'] },
    { id: 'pruina', l: 'Falta de pruina (bloom)', from: ['calid.faltaPruina'], a: 8.9, b: 15, txt: ['0 – 8,9', '9 – 15', '> 15'] },
    { id: 'total', l: 'TOTAL CALIDAD', from: ['calid.total'], a: 6.9, b: 12, txt: ['0 – 6,9', '7 – 12', '> 12'], total: true }
  ]
};

// Norma de Calidad Merex MX-MC-01 V.01, Tabla 9 «Parámetros tolerancia defectos producto
// terminado»: un tope por defecto (%). Cumple si el valor (redondeado a 1 decimal) <= max.
export const TERMINADO = {
  cond: [
    { id: 'pudricion', l: 'Pudrición blanda', from: ['cond.pudricion'], max: 0 },
    { id: 'micelio', l: 'Micelio', from: ['cond.micelio'], max: 0 },
    { id: 'herida', l: 'Heridas abiertas', from: ['cond.heridaAbierta', 'cond.partidura'], max: 0 },
    { id: 'cicatrizada', l: 'Heridas abiertas cicatrizadas', from: ['cond.heridaCicatrizada'], max: 1 },
    { id: 'desgarro', l: 'Pedicelo desgarrado', from: ['cond.desgarro'], max: 2 },
    { id: 'exudacion', l: 'Exudación de jugo', from: ['cond.exudacion'], max: 0 },
    { id: 'blanda', l: 'Fruta blanda', from: ['cond.frutaBlanda'], max: 6 },
    { id: 'machucon', l: 'Machucón', from: ['cond.machucon'], max: 5 },
    { id: 'deshidratado', l: 'Deshidratado', from: ['cond.deshidratacion'], max: 4 },
    { id: 'total', l: 'Sumatoria defectos de condición', from: ['cond.total'], max: 6, total: true }
  ],
  calid: [
    { id: 'bloom', l: 'Falta de bloom', from: ['calid.faltaPruina'], max: 6 },
    { id: 'tierra', l: 'Tierra', from: ['calid.tierra'], max: 0 },
    { id: 'russet', l: 'Russet / cicatrices', from: ['calid.russet'], max: 7 },
    { id: 'verde', l: 'Fruta inmadura verde', from: ['calid.verdes'], max: 3 },
    { id: 'roja', l: 'Fruta inmadura roja', from: ['calid.rojos'], max: 6 },
    { id: 'floral', l: 'Frutos con restos florales', from: ['calid.restoFloral'], max: 6 },
    { id: 'insecto', l: 'Presencia y/o daño de insecto', from: ['calid.insectos'], max: 0 },
    { id: 'total', l: 'Sumatoria defectos de calidad', from: ['calid.total'], max: 10, total: true }
  ]
};
export const TERMINADO_FUENTE = 'Norma de Calidad Merex MX-MC-01 V.01, Tabla 9 (producto terminado)';

// Bajo este % de exportable el lote se objeta (Norma MX-MC-01, punto 3).
export const EXPORTABLE_MIN = 75;

const PRES_TXT = ['Ausente', 'Ausente', 'Presente'];
export const rangos = (p) => (p.pres ? PRES_TXT : p.txt);

const r1 = (v) => Math.round(v * 10) / 10;

export function nivel(p, v) {
  if (v === null || v === undefined) return null;
  const x = r1(v);
  if (p.pres) return x > 0 ? 2 : 0;
  if (p.min !== undefined) return x < p.min ? 2 : 0;
  if (x <= p.a) return 0;
  if (x <= p.b) return 1;
  return 2;
}

/** Valor (%) de un parámetro: suma de sus filas; null si su tabla no tiene datos. */
function valorDe(p, calc, meta) {
  if (!evaluable(meta, p.from[0].split('.')[0])) return null;
  return p.from.reduce((acc, key) => acc + (calc[key.endsWith('.total') ? key : `${key}.pct`] ?? 0), 0);
}

/** Tabla 9 de la norma: por grupo, [{ p, v, ok }] (ok: true cumple · false no cumple · null sin datos). */
export function evaluarTerminado(calc, meta) {
  const out = {};
  for (const g of Object.keys(TERMINADO)) {
    out[g] = TERMINADO[g].map((p) => {
      const v = valorDe(p, calc, meta);
      return { p, v, ok: v === null ? null : r1(v) <= p.max };
    });
  }
  return out;
}

/** ¿La tabla `k` tiene datos con los que se pueda calcular %? (vacío = 0 en ese caso) */
function evaluable(meta, k) {
  const m = meta.dist[k];
  return !!(m && m.any && (m.modo === 'pct' || m.base > 0));
}

/**
 * Evalúa todos los parámetros. Devuelve, por grupo (cond / calid):
 *  { items: [{ p, v, n }], peor: { n, p } | null, total: { v, n } }
 */
export function evaluar(d, calc, meta) {
  const out = {};
  for (const g of Object.keys(TOLERANCIAS)) {
    const items = TOLERANCIAS[g].map((p) => {
      let v = null;
      if (p.from[0] === 'brix') {
        v = calc['brix.avg'] ?? null;
      } else {
        v = valorDe(p, calc, meta);
      }
      return { p, v, n: nivel(p, v) };
    });
    let peor = null;
    for (const it of items) if (it.n !== null && (!peor || it.n > peor.n)) peor = it;
    const tot = items.find((it) => it.p.total);
    out[g] = { items, peor, total: tot };
  }
  return out;
}
