// Tolerancias del Informecampo Arándanos: Norma de Calidad Merex MX-MC-01 V.01,
// Tabla 9 «Parámetros tolerancia defectos producto terminado» (temporada 2026-2027).
//
// Desde la v1.4.0 el semáforo sigue SOLO esta tabla (pedido de Gabriel Moraga, 21-12-2026).
// Antes usaba la tabla «Bulk directo de huerto» de Francisca Bastías (28-11), que se retiró.
//
// Cada parámetro tiene un tope (max, en %) y toma su valor de una o más filas (`from`).
// Con el valor redondeado a 1 decimal (igual que se muestra):
//   valor >  tope              -> nivel 2 (C / 3, rojo: fuera de parámetro)
//   valor >= 80 % del tope     -> nivel 1 (B / 2, amarillo: cerca del tope)
//   valor <  80 % del tope     -> nivel 0 (A / 1, verde: dentro de parámetro)
// Con tope 0 no hay amarillo: cualquier valor sobre 0 es rojo.
// Lo que la Tabla 9 no tiene (partidura sola, sobre madura, con pedicelo, pre-calibre,
// contaminación, colapsada, helada, pulpa oxidada, Brix) se anota y suma, pero no se pinta.
//
// Para corregir un tope o una equivalencia, basta con editar este archivo.

export const FUENTE = 'Norma de Calidad Merex MX-MC-01 V.01, Tabla 9';

// Amarillo desde esta fracción del tope
export const AVISO = 0.8;

export const NIVELES = {
  cond: ['A', 'B', 'C'],
  calid: ['1', '2', '3']
};

export const TOLERANCIAS = {
  cond: [
    { id: 'pudricion', l: 'Pudrición blanda', from: ['cond.pudricion'], max: 0 },
    { id: 'micelio', l: 'Micelio', from: ['cond.micelio'], max: 0 },
    // «Heridas abiertas» incluye la partidura: la lámina de la norma las junta («heridas abiertas o partiduras»).
    { id: 'herida', l: 'Heridas abiertas', from: ['cond.heridaAbierta', 'cond.partidura'], max: 0 },
    { id: 'cicatrizada', l: 'Heridas abiertas cicatrizadas', from: ['cond.heridaCicatrizada'], max: 1 },
    { id: 'desgarro', l: 'Pedicelo desgarrado', from: ['cond.desgarro'], max: 2 },
    { id: 'exudacion', l: 'Exudación de jugo', from: ['cond.exudacion'], max: 0 },
    { id: 'blanda', l: 'Fruta blanda', from: ['cond.frutaBlanda'], max: 6 },
    { id: 'machucon', l: 'Machucón', from: ['cond.machucon'], max: 5 },
    { id: 'deshidratado', l: 'Deshidratado', from: ['cond.deshidratacion'], max: 4 },
    { id: 'total', l: 'SUMATORIA DEFECTOS DE CONDICIÓN', from: ['cond.total'], max: 6, total: true }
  ],
  calid: [
    { id: 'bloom', l: 'Falta de bloom', from: ['calid.faltaPruina'], max: 6 },
    { id: 'tierra', l: 'Tierra', from: ['calid.tierra'], max: 0 },
    { id: 'russet', l: 'Russet / cicatrices', from: ['calid.russet'], max: 7 },
    { id: 'verde', l: 'Fruta inmadura verde', from: ['calid.verdes'], max: 3 },
    { id: 'roja', l: 'Fruta inmadura roja', from: ['calid.rojos'], max: 6 },
    { id: 'floral', l: 'Frutos con restos florales', from: ['calid.restoFloral'], max: 6 },
    { id: 'insecto', l: 'Presencia y/o daño de insecto', from: ['calid.insectos'], max: 0 },
    { id: 'total', l: 'SUMATORIA DEFECTOS DE CALIDAD', from: ['calid.total'], max: 10, total: true }
  ]
};

// Bajo este % de exportable el lote se objeta (Norma MX-MC-01, punto 3).
export const EXPORTABLE_MIN = 75;

const r1 = (v) => Math.round(v * 10) / 10;
const coma = (x) => String(x).replace('.', ',');

/** Desde qué valor (%) un parámetro es amarillo (null si su tope es 0). */
export const limiteAviso = (p) => (p.max > 0 ? r1(p.max * AVISO) : null);

/** Texto de los tres rangos [verde, amarillo, rojo]. */
export function rangos(p) {
  if (!(p.max > 0)) return ['0', '', '> 0'];
  const a = coma(limiteAviso(p));
  return [`< ${a}`, `${a} – ${coma(p.max)}`, `> ${coma(p.max)}`];
}

export function nivel(p, v) {
  if (v === null || v === undefined) return null;
  const x = r1(v);
  if (x > p.max) return 2;
  const a = limiteAviso(p);
  if (a !== null && x >= a) return 1;
  return 0;
}

/** Desde qué valor (redondeado a 1 decimal) un parámetro es rojo y amarillo: [operador, número].
 *  Lo usa la base en Excel (js/excel.js) para sus fórmulas y colores. */
export const umbral = (p) => ({ rojo: ['>', p.max], amarillo: p.max > 0 ? ['>=', limiteAviso(p)] : null });

/** ¿La tabla `k` tiene datos con los que se pueda calcular %? (vacío = 0 en ese caso) */
function evaluable(meta, k) {
  const m = meta.dist[k];
  return !!(m && m.any && (m.modo === 'pct' || m.base > 0));
}

/** Valor (%) de un parámetro: suma de sus filas; null si su tabla no tiene datos. */
function valorDe(p, calc, meta) {
  if (!evaluable(meta, p.from[0].split('.')[0])) return null;
  return p.from.reduce((acc, key) => acc + (calc[key.endsWith('.total') ? key : `${key}.pct`] ?? 0), 0);
}

/**
 * Evalúa todos los parámetros. Devuelve, por grupo (cond / calid):
 *  { items: [{ p, v, n }], peor: { n, p } | null, total: { v, n } }
 */
export function evaluar(d, calc, meta) {
  const out = {};
  for (const g of Object.keys(TOLERANCIAS)) {
    const items = TOLERANCIAS[g].map((p) => {
      const v = valorDe(p, calc, meta);
      return { p, v, n: nivel(p, v) };
    });
    let peor = null;
    for (const it of items) if (it.n !== null && (!peor || it.n > peor.n)) peor = it;
    const tot = items.find((it) => it.p.total);
    out[g] = { items, peor, total: tot };
  }
  return out;
}
