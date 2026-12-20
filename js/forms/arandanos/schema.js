// Formulario "Informecampo Arándanos" (control de calidad en terreno, Merex).
// Parámetros: mensaje de Gabriel Moraga (19-12-2026), tabla de tolerancias de
// Francisca Bastías (28-11-2026) e informe de recepción de LPS (calibres, firmeza, Brix).
import { todayISO, nowHM, num } from '../../util.js';
import { compute, renderSummary, strip, decorate } from './compute.js';
import { generatePdf } from './pdf.js';
import * as TOL from './tolerancias.js';
import { CALIBRES, CONDICION, CALIDAD, OXIDADA, FIRMEZA } from './fields.js';

// Versión de los datos del informe (sube cuando cambian las filas)
const DATA_V = 1;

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
        { type: 'number', k: 'muestra', label: 'Muestra', unitFrom: 'unidad', help: 'Los porcentajes se calculan sobre este valor. También puedes ingresar los % directo en cada tabla.' }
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
        { type: 'heading', label: 'Distribución de calibres' },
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
        { type: 'readings', k: 'durofel', label: 'Firmeza Durofel (UD)' },
        { type: 'counts', k: 'firmeza', label: 'Curva de firmeza (máquina)', rows: FIRMEZA },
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
    notas: ['Equivalencias: partidura = grieta por agua; desgarro pedicelar = pedicelo desgarrado; exudación / colapsado = rota; russet y cicatrices = russet / herida cicatrizada; pedicelo = frutos con pedicelo.',
      'Fuente: tabla enviada por Gabriel Moraga (WhatsApp, 27-11-2026) y Francisca Bastías (correo, 28-11-2026).']
  },
  compute,
  renderSummary,
  strip,
  decorate,
  generatePdf
};

export default form;
