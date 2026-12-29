// Formulario "Informecampo Arándanos" (control de calidad en terreno, Merex).
// Parámetros: mensaje de Gabriel Moraga (19-12-2026), tabla de tolerancias de
// Francisca Bastías (28-11-2026), informe de recepción de LPS y, desde la v1.3.0, la
// Norma de Calidad Merex MX-MC-01 V.01 (temporada 2026-2027; Gabriel, 21-12-2026).
import { todayISO, nowHM, num } from '../../util.js';
import { compute, renderSummary, strip, decorate } from './compute.js';
import { generatePdf } from './pdf.js';
import * as TOL from './tolerancias.js';
import { CALIBRES, CONDICION, CALIDAD, OXIDADA, FIRMEZA } from './fields.js';

// Versión de los datos del informe (sube cuando cambian las filas)
const DATA_V = 2;

const vacio = (x) => x === undefined || x === null || String(x).trim() === '';
const conComa = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/**
 * v1 -> v2 (Norma MX-MC-01): el pre-calibre deja de ser defecto de calidad y pasa a ser
 * una fila de la tabla de calibres; la curva de firmeza pasa a 5 categorías
 * (Blanda -> Blando, Ultra firme -> Extra firme; Sensible es nueva).
 */
function migrarNorma(d) {
  const sc = d['calid.preCalibre.cant'];
  const sp = d['calid.preCalibre.pct'];
  if (!vacio(sc) || !vacio(sp)) {
    const sm = d['calid.modo'] || 'cant';
    const calibreVacio = !Object.keys(d).some((k) => k.startsWith('calibre.') && k !== 'calibre.modo' && !vacio(d[k]));
    if (calibreVacio) d['calibre.modo'] = sm;
    const tm = d['calibre.modo'] || 'cant';
    const m = num(d.muestra);
    if (sm === tm) {
      if (!vacio(sc)) d['calibre.preCalibre.cant'] = sc;
      if (!vacio(sp)) d['calibre.preCalibre.pct'] = sp;
    } else if (sm === 'cant' && num(sc) !== null && m > 0) {
      d['calibre.preCalibre.pct'] = conComa((num(sc) / m) * 100);
    } else if (sm === 'pct' && num(sp) !== null && m > 0) {
      d['calibre.preCalibre.cant'] = conComa((num(sp) * m) / 100);
    } else {
      const nota = `Pre-calibre anotado antes en calidad: ${!vacio(sc) ? sc : sp + '%'} (revisar en Calibres).`;
      d.observaciones = d.observaciones ? `${d.observaciones}\n${nota}` : nota;
    }
  }
  delete d['calid.preCalibre.cant'];
  delete d['calid.preCalibre.pct'];
  for (const [de, a] of [['blanda', 'blando'], ['ultraFirme', 'extraFirme']]) {
    if (!vacio(d[`firmeza.${de}`]) && vacio(d[`firmeza.${a}`])) d[`firmeza.${a}`] = d[`firmeza.${de}`];
    delete d[`firmeza.${de}`];
  }
  if (!Array.isArray(d.firmpro)) d.firmpro = ['', '', '', '', ''];
}

const form = {
  id: 'arandanos',
  title: 'Informecampo Arándanos',
  description: 'Control de arándano en huerto: calibres, defectos, firmeza, Brix y temperatura.',

  // Valores fijos del documento Merex. PENDIENTE: completar cuando estén disponibles.
  codigo: '',
  revision: '',

  // Sugerencias iniciales (se suman los valores que se vayan escribiendo).
  // Listas con nombre propio para no mezclarse con las de cerezas.
  listas: {
    variedadArandano: ['Blue Ribbon', 'Brigitta', 'Duke', 'Legacy', 'Suzie Blue'],
    campoArandano: []
  },

  // Al duplicar un informe (siguiente muestra del mismo lote) se conservan estos datos
  dupKeep: ['productor', 'campo', 'cuartel', 'variedad', 'lote', 'guia', 'tipoEnvase', 'unidad', 'muestra', 'inspector'],
  dupNext(d) {
    const n = num(d.nMuestra);
    return n !== null ? { nMuestra: String(Math.round(n) + 1) } : {};
  },
  dupTitle: 'Siguiente muestra (mismo lote)',

  newData(settings) {
    return {
      fecha: todayISO(),
      hora: nowHM(),
      nMuestra: '1',
      unidad: 'frutos',
      tipoEnvase: 'bins',
      tPulpa: ['', '', ''],
      durofel: ['', '', '', '', ''],
      firmpro: ['', '', '', '', ''],
      brix: ['', '', ''],
      inspector: settings.inspector || '',
      fotos: [],
      _v: DATA_V
    };
  },

  /** Adapta informes guardados con versiones anteriores. Devuelve true si cambió algo. */
  migrate(d) {
    if ((d._v || 1) >= DATA_V && Array.isArray(d.fotos)) return false;
    if (!Array.isArray(d.fotos)) d.fotos = [];
    if ((d._v || 1) < 2) migrarNorma(d);
    d._v = DATA_V;
    return true;
  },

  recordTitle: (d) => d.productor || 'Sin productor',
  recordSubtitle: (d) => [
    d.nMuestra ? `Muestra ${d.nMuestra}` : '',
    d.variedad,
    d.campo,
    d.fecha ? d.fecha.split('-').reverse().join('-') : '',
    d.lote ? `Lote ${d.lote}` : ''
  ].filter(Boolean).join(' · '),

  sections: [
    {
      id: 'recepcion',
      title: 'Recepción',
      items: [
        { type: 'text', k: 'productor', label: 'Productor', list: 'productor' },
        { type: 'text', k: 'campo', label: 'Campo / huerto', list: 'campoArandano', placeholder: 'Ej.: La Quinta Longaví' },
        { type: 'text', k: 'cuartel', label: 'Cuartel', list: 'cuartel', half: true },
        { type: 'text', k: 'variedad', label: 'Variedad', list: 'variedadArandano', half: true },
        { type: 'date', k: 'fecha', label: 'Fecha', half: true },
        { type: 'time', k: 'hora', label: 'Hora', half: true },
        { type: 'number', k: 'nMuestra', label: 'N° muestra', int: true, half: true },
        { type: 'text', k: 'lote', label: 'N° Lote', list: 'lote', half: true },
        { type: 'text', k: 'guia', label: 'N° Guía', half: true },
        { type: 'number', k: 'pesoNeto', label: 'Kilos', unit: 'kg', half: true },
        { type: 'seg', k: 'tipoEnvase', label: 'Envase', options: [{ v: 'bins', l: 'Bins' }, { v: 'totes', l: 'Totes' }, { v: 'bandejas', l: 'Bandejas' }] },
        { type: 'number', k: 'nEnvases', label: 'N° de envases', int: true, half: true },
        { type: 'seg', k: 'unidad', label: 'Unidad de la muestra', options: [{ v: 'frutos', l: 'N° frutos' }, { v: 'gr', l: 'Gramos' }], help: 'Se usa en toda la hoja: calibres y defectos.' },
        { type: 'number', k: 'muestra', label: 'Muestra', unitFrom: 'unidad', help: 'Los porcentajes se calculan sobre este valor. También puedes ingresar los % directo en cada tabla. Muestra según la norma (por variedad): menos de 4 pallets 500 g · 4 a 8 pallets 1000 g · 8 a 12 pallets 1500 g · más de 12 pallets 2000 g.' }
      ]
    },
    {
      id: 'temperatura',
      title: 'Temperatura y envase',
      items: [
        { type: 'readings', k: 'tPulpa', label: 'T° pulpa (°C)' },
        { type: 'number', k: 'tCamion', label: 'T° camión', unit: '°C', half: true },
        { type: 'number', k: 'tAmbiente', label: 'T° ambiente', unit: '°C', half: true },
        { type: 'heading', label: 'Envase' },
        { type: 'check3', k: 'estiba', label: 'Estiba' },
        { type: 'check3', k: 'llenado', label: 'Llenado' },
        { type: 'check3', k: 'limpieza', label: 'Limpieza envase' }
      ]
    },
    {
      id: 'calibres',
      title: 'Calibres',
      items: [
        { type: 'heading', label: 'Distribución de calibres', help: 'Calibres de la norma Merex: pre-calibre menor a 12 mm, J 12,1 a 14 mm, SJ 14,1 a 16 mm y 16 UP mayor a 16 mm. El pre-calibre no es exportable.' },
        { type: 'dist', k: 'calibre', colLabel: 'Calibre', rows: CALIBRES }
      ]
    },
    {
      id: 'condicion',
      title: 'Defectos de condición',
      items: [
        { type: 'dist', k: 'cond', colLabel: 'Defecto', rows: CONDICION, totalLabel: 'Total condición' },
        { type: 'heading', label: 'Pulpa oxidada', help: 'Se evalúa aparte (fruta cortada): no suma al total de condición.' },
        { type: 'dist', k: 'oxid', colLabel: 'Frutos', rows: OXIDADA, noTotal: true },
        { type: 'slot', id: 'tol-cond' }
      ]
    },
    {
      id: 'calidad',
      title: 'Defectos de calidad',
      items: [
        { type: 'dist', k: 'calid', colLabel: 'Defecto', rows: CALIDAD, totalLabel: 'Total calidad' },
        { type: 'slot', id: 'tol-calid' }
      ]
    },
    {
      id: 'firmeza',
      title: 'Firmeza y Brix',
      items: [
        { type: 'note', html: 'Según la norma, la firmeza y el calibre se miden en una muestra aparte de 100 frutos sin manipular, con el FirmPro.' },
        { type: 'readings', k: 'firmpro', label: 'Firmeza FirmPro (UFP)' },
        { type: 'readings', k: 'durofel', label: 'Firmeza Durofel (UD)' },
        { type: 'counts', k: 'firmeza', label: 'Curva de firmeza (FirmPro)', rows: FIRMEZA },
        { type: 'heading', label: 'Sólidos solubles' },
        { type: 'readings', k: 'brix', label: 'Brix (°Bx)' }
      ]
    },
    {
      id: 'fotos',
      title: 'Fotos',
      items: [
        { type: 'photos', k: 'fotos', help: 'Hasta 12 fotos. Escribe en el comentario qué muestra cada una (p. ej. «Machucón», «Frutos rojos»). Salen como anexo al final del PDF.' }
      ]
    },
    {
      id: 'cierre',
      title: 'Observaciones y firma',
      items: [
        { type: 'textarea', k: 'observaciones', label: 'Observaciones', rows: 4 },
        { type: 'text', k: 'inspector', label: 'Inspector (nombre)' },
        { type: 'signature', k: 'firma', label: 'Firma del inspector' }
      ]
    },
    {
      id: 'resumen',
      title: 'Resumen y PDF',
      items: [{ type: 'summary' }]
    }
  ],

  tolerancias: {
    ...TOL,
    titulo: 'TOLERANCIAS NORMA MEREX MX-MC-01 (TABLA 9)',
    clasifica: [
      'Cómo se clasifica: el valor se redondea a 1 decimal. Sobre el tope = rojo (fuera de parámetro); desde el 80 % del tope hasta el tope = amarillo; bajo el 80 % = verde (dentro de parámetro).',
      'Con tope 0 % no hay amarillo: cualquier valor mayor que 0 es rojo. Filas sin dato cuentan como 0 si la tabla del formulario tiene datos.'
    ],
    notas: ['Heridas abiertas = herida abierta + partidura (la lámina «Defectos en arándanos» de la norma las junta). Las filas que la Tabla 9 no tiene (sobre madura, con pedicelo, contaminación, colapsada, helada, otros) suman al total pero no se pintan; pre-calibre, pulpa oxidada y Brix se informan sin color. Bajo 75 % de exportable el lote se objeta.',
      'Fuente: Norma de Calidad Merex MX-MC-01 V.01, temporada 2026-2027 (enviada por Gabriel Moraga, 21-12-2026). Semáforo pedido por Gabriel: rojo sobre el tope, amarillo desde el 80 % del tope, verde bajo eso.']
  },

  // Base en Excel (js/excel.js): las columnas salen del esquema; aquí va lo propio de este formulario
  excel: {
    prefijos: { calibre: 'Calibre', cond: 'Cond.', oxid: 'Aparte:', calid: 'Cal.', firmeza: 'Curva' },
    noExportable: ['cond.total', 'calid.total', 'calibre.preCalibre.pct'],
    filtros: ['productor', 'variedad', 'campo'],
    resumenPor: ['productor', 'variedad', '_mes'],
    dimensiones: ['cuartel', 'lote', 'inspector'],
    paginas: ['campo', 'cuartel', '_mes'],
    brix: 'brix.avg'
  },
  compute,
  renderSummary,
  strip,
  decorate,
  generatePdf
};

export default form;
