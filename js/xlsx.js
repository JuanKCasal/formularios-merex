// Escribir y leer archivos .xlsx (v1.6.0), sin más librería que fflate (el zip).
//
// Un .xlsx es un zip con archivos XML. Aquí está solo lo genérico: estilos, hojas, tabla
// de Excel, formato condicional, listas desplegables y tablas dinámicas. Qué columnas y
// qué hojas lleva la base de los informes se decide en js/excel.js.

/* ---------------------------- Utilidades ---------------------------- */

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const NSR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// XML no admite caracteres de control (pueden venir pegados desde otra app)
// eslint-disable-next-line no-control-regex
const limpio = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
export const x = (s) => limpio(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** 0 -> A, 26 -> AA */
export function col(n) {
  let s = '';
  for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}
/** Fila y columna desde 0 -> «A1» */
export const ref = (r, c, abs = false) => (abs ? `$${col(c)}$${r + 1}` : `${col(c)}${r + 1}`);

/** Fecha local -> número de serie de Excel (días desde 1899-12-30). */
export const serial = (a, m, d, h = 0, mi = 0, s = 0) => Date.UTC(a, m - 1, d, h, mi, s) / 86400000 + 25569;

/* ---------------------------- Libro ---------------------------- */

export class Libro {
  constructor() {
    this.hojas = [];
    this.textos = new Map();
    this.fuentes = ['<font><sz val="10"/><color rgb="FF1F2933"/><name val="Arial"/><family val="2"/></font>'];
    this.rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.bordes = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    this.formatos = [];
    this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    this.dxfs = [];
    this.caches = [];
    this.nTabla = 0;
    this.nDinamica = 0;
  }

  _idx(lista, xml) {
    let i = lista.indexOf(xml);
    if (i < 0) i = lista.push(xml) - 1;
    return i;
  }

  _numFmt(f) {
    if (!f) return 0;
    let i = this.formatos.indexOf(f);
    if (i < 0) i = this.formatos.push(f) - 1;
    return 164 + i;
  }

  /** Estilo de celda: { b, i, sz, color, fill, borde, fmt, h, v, wrap, sangria } -> índice */
  estilo(o = {}) {
    const f = this._idx(this.fuentes, `<font>${o.b ? '<b/>' : ''}${o.i ? '<i/>' : ''}<sz val="${o.sz || 10}"/><color rgb="FF${o.color || '1F2933'}"/><name val="Arial"/><family val="2"/></font>`);
    const l = o.fill ? this._idx(this.rellenos, `<fill><patternFill patternType="solid"><fgColor rgb="FF${o.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const lado = (n) => `<${n} style="thin"><color rgb="FF${o.borde}"/></${n}>`;
    const b = o.borde ? this._idx(this.bordes, `<border>${lado('left')}${lado('right')}${lado('top')}${lado('bottom')}<diagonal/></border>`) : 0;
    const n = this._numFmt(o.fmt);
    const al = o.h || o.v || o.wrap || o.sangria
      ? `<alignment${o.h ? ` horizontal="${o.h}"` : ''}${o.v ? ` vertical="${o.v}"` : ''}${o.wrap ? ' wrapText="1"' : ''}${o.sangria ? ` indent="${o.sangria}"` : ''}/>` : '';
    return this._idx(this.xfs, `<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="${b}" xfId="0"${n ? ' applyNumberFormat="1"' : ''} applyFont="1"${l ? ' applyFill="1"' : ''}${b ? ' applyBorder="1"' : ''}${al ? ` applyAlignment="1">${al}</xf>` : '/>'}`);
  }

  /** Formato del formato condicional -> índice dxf */
  dxf({ color, fill, b }) {
    return this._idx(this.dxfs, `<dxf>${color || b ? `<font>${b ? '<b/>' : ''}${color ? `<color rgb="FF${color}"/>` : ''}</font>` : ''}${fill ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${fill}"/><bgColor rgb="FF${fill}"/></patternFill></fill>` : ''}</dxf>`);
  }

  texto(s) {
    const t = limpio(s);
    if (!this.textos.has(t)) this.textos.set(t, this.textos.size);
    return this.textos.get(t);
  }

  hoja(nombre, op = {}) {
    const h = new Hoja(this, nombre, op);
    this.hojas.push(h);
    return h;
  }

  /** Genera los bytes del .xlsx */
  bytes(info = {}) {
    const enc = new TextEncoder();
    const out = {};
    const pon = (ruta, xml) => { out[ruta] = enc.encode(CAB + xml); };
    const tipos = [];
    const relLibro = [];

    this.hojas.forEach((h, i) => {
      const n = i + 1;
      const rels = [];
      h.tablas.forEach((t) => {
        rels.push([`${REL}/table`, `../tables/table${t.id}.xml`]);
        pon(`xl/tables/table${t.id}.xml`, t.xml);
        tipos.push([`/xl/tables/table${t.id}.xml`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml']);
      });
      h.dinamicas.forEach((p) => {
        rels.push([`${REL}/pivotTable`, `../pivotTables/pivotTable${p.id}.xml`]);
        pon(`xl/pivotTables/pivotTable${p.id}.xml`, p.xml);
        pon(`xl/pivotTables/_rels/pivotTable${p.id}.xml.rels`, relsXml([[`${REL}/pivotCacheDefinition`, `../pivotCache/pivotCacheDefinition${p.cache}.xml`]]));
        tipos.push([`/xl/pivotTables/pivotTable${p.id}.xml`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotTable+xml']);
      });
      pon(`xl/worksheets/sheet${n}.xml`, h.xml(i === (info.activa || 0)));
      if (rels.length) pon(`xl/worksheets/_rels/sheet${n}.xml.rels`, relsXml(rels));
      tipos.push([`/xl/worksheets/sheet${n}.xml`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml']);
      relLibro.push([`${REL}/worksheet`, `worksheets/sheet${n}.xml`]);
    });
    relLibro.push([`${REL}/styles`, 'styles.xml'], [`${REL}/sharedStrings`, 'sharedStrings.xml']);
    const primerCache = relLibro.length + 1;
    this.caches.forEach((c, i) => {
      const n = i + 1;
      relLibro.push([`${REL}/pivotCacheDefinition`, `pivotCache/pivotCacheDefinition${n}.xml`]);
      pon(`xl/pivotCache/pivotCacheDefinition${n}.xml`, c.def);
      pon(`xl/pivotCache/pivotCacheRecords${n}.xml`, c.rec);
      pon(`xl/pivotCache/_rels/pivotCacheDefinition${n}.xml.rels`, relsXml([[`${REL}/pivotCacheRecords`, `pivotCacheRecords${n}.xml`]]));
      tipos.push([`/xl/pivotCache/pivotCacheDefinition${n}.xml`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheDefinition+xml']);
      tipos.push([`/xl/pivotCache/pivotCacheRecords${n}.xml`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.pivotCacheRecords+xml']);
    });

    pon('xl/workbook.xml', `<workbook xmlns="${NS}" xmlns:r="${NSR}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="15000" activeTab="${info.activa || 0}"/></bookViews><sheets>${this.hojas.map((h, i) => `<sheet name="${x(h.nombre)}" sheetId="${i + 1}"${h.op.oculta ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/>${this.caches.length ? `<pivotCaches>${this.caches.map((c, i) => `<pivotCache cacheId="${i + 1}" r:id="rId${primerCache + i}"/>`).join('')}</pivotCaches>` : ''}</workbook>`);
    pon('xl/_rels/workbook.xml.rels', relsXml(relLibro));
    pon('xl/styles.xml', `<styleSheet xmlns="${NS}">${this.formatos.length ? `<numFmts count="${this.formatos.length}">${this.formatos.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(f)}"/>`).join('')}</numFmts>` : ''}<fonts count="${this.fuentes.length}">${this.fuentes.join('')}</fonts><fills count="${this.rellenos.length}">${this.rellenos.join('')}</fills><borders count="${this.bordes.length}">${this.bordes.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="${this.dxfs.length}">${this.dxfs.join('')}</dxfs><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>`);
    pon('xl/sharedStrings.xml', `<sst xmlns="${NS}" uniqueCount="${this.textos.size}">${[...this.textos.keys()].map((t) => `<si><t xml:space="preserve">${x(t)}</t></si>`).join('')}</sst>`);
    const ahora = new Date().toISOString().slice(0, 19) + 'Z';
    pon('docProps/core.xml', `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(info.titulo)}</dc:title><dc:creator>${x(info.creador)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${ahora}</dcterms:created></cp:coreProperties>`);
    pon('docProps/app.xml', '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>');
    pon('_rels/.rels', relsXml([[`${REL}/officeDocument`, 'xl/workbook.xml'], ['http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'], [`${REL}/extended-properties`, 'docProps/app.xml']]));
    pon('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${tipos.map(([p, t]) => `<Override PartName="${p}" ContentType="${t}"/>`).join('')}</Types>`);

    // [Content_Types].xml va primero en el zip (así lo escribe Excel)
    const orden = {};
    for (const k of ['[Content_Types].xml', '_rels/.rels', ...Object.keys(out)]) orden[k] = out[k];
    return window.fflate.zipSync(orden, { level: 6 });
  }
}

function relsXml(rels) {
  return `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.map(([t, d], i) => `<Relationship Id="rId${i + 1}" Type="${t}" Target="${d}"/>`).join('')}</Relationships>`;
}

/* ---------------------------- Hoja ---------------------------- */

class Hoja {
  constructor(libro, nombre, op) {
    Object.assign(this, { libro, nombre, op, filas: new Map(), altos: {}, cols: [], unidas: [], condicional: [], listas: [], tablas: [], dinamicas: [] });
  }

  /** Celda (fila y columna desde 0). v: número, texto o null; f: fórmula sin «=». */
  pon(r, c, v, s = 0, f = null) {
    if (!this.filas.has(r)) this.filas.set(r, new Map());
    this.filas.get(r).set(c, { v, s, f });
  }

  unir(r1, c1, r2, c2) { this.unidas.push(`${ref(r1, c1)}:${ref(r2, c2)}`); }

  /** reglas: [{ f: fórmula, dxf }] en orden de prioridad (gana la primera). */
  condicion(rango, reglas) { this.condicional.push({ rango, reglas }); }

  barras(rango, color) { this.condicional.push({ rango, barra: color }); }

  /** Lista desplegable. formula: '"A,B"' o Hoja!$A$1:$A$9. libre = deja escribir otro valor. */
  lista(rango, formula, libre = false) { this.listas.push({ rango, formula, libre }); }

  /** Convierte un rango en tabla de Excel. cols: [{ n, f }] */
  tabla(nombre, r1, c1, r2, cols, estilo) {
    const id = ++this.libro.nTabla;
    const rng = `${ref(r1, c1)}:${ref(r2, c1 + cols.length - 1)}`;
    this.tablas.push({
      id,
      xml: `<table xmlns="${NS}" id="${id}" name="${nombre}" displayName="${nombre}" ref="${rng}" totalsRowShown="0"><autoFilter ref="${rng}"/><tableColumns count="${cols.length}">${cols.map((k, i) => `<tableColumn id="${i + 1}" name="${x(k.n)}"${k.f ? `><calculatedColumnFormula>${x(k.f)}</calculatedColumnFormula></tableColumn>` : '/>'}`).join('')}</tableColumns><tableStyleInfo name="${estilo}" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`
    });
  }

  xml(activa) {
    const L = this.libro;
    const { op } = this;
    let maxR = 0;
    let maxC = 0;
    const filas = [...this.filas.keys()].sort((a, b) => a - b).map((r) => {
      const m = this.filas.get(r);
      maxR = Math.max(maxR, r);
      const cs = [...m.keys()].sort((a, b) => a - b).map((c) => {
        maxC = Math.max(maxC, c);
        const { v, s, f } = m.get(c);
        const a = `<c r="${ref(r, c)}"${s ? ` s="${s}"` : ''}`;
        const fx = f ? `<f>${x(f)}</f>` : '';
        if (v === null || v === undefined || (v === '' && !f)) return f ? `${a}>${fx}</c>` : `${a}/>`;
        if (typeof v === 'number') return `${a}>${fx}<v>${v}</v></c>`;
        if (f) return `${a} t="str">${fx}<v>${x(v)}</v></c>`;
        return `${a} t="s"><v>${L.texto(v)}</v></c>`;
      }).join('');
      return `<row r="${r + 1}"${this.altos[r] ? ` ht="${this.altos[r]}" customHeight="1"` : ''}>${cs}</row>`;
    }).join('');

    const pane = op.fijar
      ? `<pane${op.fijar[1] ? ` xSplit="${op.fijar[1]}"` : ''}${op.fijar[0] ? ` ySplit="${op.fijar[0]}"` : ''} topLeftCell="${ref(op.fijar[0], op.fijar[1])}" activePane="${op.fijar[0] && op.fijar[1] ? 'bottomRight' : op.fijar[0] ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
    const nivel = this.cols.some((c) => c && c.grupo);
    let prio = 0;
    const cf = this.condicional.map((c) => `<conditionalFormatting sqref="${c.rango}">${c.barra
      ? `<cfRule type="dataBar" priority="${++prio}"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF${c.barra}"/></dataBar></cfRule>`
      : c.reglas.map((g) => `<cfRule type="expression" dxfId="${g.dxf}" priority="${++prio}" stopIfTrue="1"><formula>${x(g.f)}</formula></cfRule>`).join('')}</conditionalFormatting>`).join('');

    return `<worksheet xmlns="${NS}" xmlns:r="${NSR}"><sheetPr>${op.color ? `<tabColor rgb="FF${op.color}"/>` : ''}<outlinePr summaryRight="0"/>${op.apaisada ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr><dimension ref="A1:${ref(maxR, maxC)}"/>`
      + `<sheetViews><sheetView${op.lineas === false ? ' showGridLines="0"' : ''}${activa ? ' tabSelected="1"' : ''} workbookViewId="0">${pane}</sheetView></sheetViews>`
      + `<sheetFormatPr defaultRowHeight="15"${nivel ? ' outlineLevelCol="1"' : ''}/>`
      + (this.cols.length ? `<cols>${this.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || 12}" customWidth="1"${c.oculta ? ' hidden="1"' : ''}${c.grupo ? ' outlineLevel="1"' : ''}${c.cerrada ? ' collapsed="1"' : ''}/>`).join('')}</cols>` : '')
      + `<sheetData>${filas}</sheetData>`
      + (this.unidas.length ? `<mergeCells count="${this.unidas.length}">${this.unidas.map((u) => `<mergeCell ref="${u}"/>`).join('')}</mergeCells>` : '')
      + cf
      + (this.listas.length ? `<dataValidations count="${this.listas.length}">${this.listas.map((l) => `<dataValidation type="list" allowBlank="1" showInputMessage="1"${l.libre ? '' : ' showErrorMessage="1"'} sqref="${l.rango}"><formula1>${x(l.formula)}</formula1></dataValidation>`).join('')}</dataValidations>` : '')
      + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>'
      + (op.apaisada ? '<pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/>' : '')
      + (op.sinAvisos ? `<ignoredErrors><ignoredError sqref="${op.sinAvisos}" numberStoredAsText="1" formula="1" formulaRange="1" calculatedColumn="1"/></ignoredErrors>` : '')
      + (this.tablas.length ? `<tableParts count="${this.tablas.length}">${this.tablas.map((t, i) => `<tablePart r:id="rId${i + 1}"/>`).join('')}</tableParts>` : '')
      + '</worksheet>';
  }
}

/* ---------------------------- Tablas dinámicas ---------------------------- */

const cmp = (a, b) => String(a).localeCompare(String(b), 'es', { numeric: true, sensitivity: 'base' });

/**
 * Datos de origen de las tablas dinámicas: la tabla de Excel `tabla`.
 * campos: [{ n, tipo: 'txt'|'num'|'fecha', eje: bool }], filas: matriz de valores.
 * Los campos con `eje` se pueden usar como filas, columnas o filtros.
 * refreshOnLoad: Excel las recalcula solo al abrir el archivo.
 */
export function cacheDinamica(libro, tabla, campos, filas) {
  const vacio = (v) => v === null || v === undefined || v === '';
  const defs = campos.map((k, j) => {
    const vals = filas.map((f) => f[j]);
    const hayVacio = vals.some(vacio);
    if (k.eje) {
      // Excel no distingue mayúsculas: «Duke» y «duke» son el mismo elemento
      const vistos = new Map();
      for (const v of vals) {
        const kk = vacio(v) ? null : String(v).toLowerCase();
        if (!vistos.has(kk)) vistos.set(kk, { i: vistos.size, v: kk === null ? null : String(v) });
      }
      const its = [...vistos.values()];
      return { k, vistos, its, xml: `<sharedItems${hayVacio ? ' containsBlank="1"' : ''} count="${its.length}">${its.map((o) => (o.v === null ? '<m/>' : `<s v="${x(o.v)}"/>`)).join('')}</sharedItems>` };
    }
    const nums = vals.filter((v) => typeof v === 'number');
    const txts = vals.filter((v) => !vacio(v) && typeof v !== 'number');
    if (!nums.length) return { k, xml: txts.length ? `<sharedItems${hayVacio ? ' containsBlank="1"' : ''}${txts.some((t) => String(t).length > 255) ? ' longText="1"' : ''}/>` : '<sharedItems containsNonDate="0" containsString="0" containsBlank="1"/>' };
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (k.tipo === 'fecha' && !txts.length) return { k, fecha: true, xml: `<sharedItems${hayVacio ? '' : ' containsSemiMixedTypes="0"'} containsNonDate="0" containsDate="1" containsString="0"${hayVacio ? ' containsBlank="1"' : ''} minDate="${iso(min)}" maxDate="${iso(max + 1)}"/>` };
    return { k, xml: `<sharedItems${hayVacio || txts.length ? '' : ' containsSemiMixedTypes="0"'}${txts.length ? ' containsMixedTypes="1"' : ' containsString="0"'}${hayVacio ? ' containsBlank="1"' : ''} containsNumber="1"${nums.every(Number.isInteger) ? ' containsInteger="1"' : ''} minValue="${min}" maxValue="${max}"/>` };
  });
  const rec = filas.map((f) => `<r>${defs.map((d, j) => {
    const v = f[j];
    if (d.vistos) return `<x v="${d.vistos.get(vacio(v) ? null : String(v).toLowerCase()).i}"/>`;
    if (vacio(v)) return '<m/>';
    if (d.fecha) return `<d v="${iso(v)}"/>`;
    return typeof v === 'number' ? `<n v="${v}"/>` : `<s v="${x(v)}"/>`;
  }).join('')}</r>`).join('');
  libro.caches.push({
    def: `<pivotCacheDefinition xmlns="${NS}" xmlns:r="${NSR}" r:id="rId1" refreshOnLoad="1" refreshedBy="Formularios Merex" refreshedDate="${serial(2026, 1, 1)}" createdVersion="6" refreshedVersion="6" minRefreshableVersion="3" recordCount="${filas.length}"><cacheSource type="worksheet"><worksheetSource name="${tabla}"/></cacheSource><cacheFields count="${defs.length}">${defs.map((d) => `<cacheField name="${x(d.k.n)}" numFmtId="0">${d.xml}</cacheField>`).join('')}</cacheFields></pivotCacheDefinition>`,
    rec: `<pivotCacheRecords xmlns="${NS}" xmlns:r="${NSR}" count="${filas.length}">${rec}</pivotCacheRecords>`
  });
  return { n: libro.caches.length, defs, filas, libro };
}

const iso = (n) => new Date(Math.round((n - 25569) * 86400000)).toISOString().slice(0, 19);

/**
 * Tabla dinámica. o: { nombre, r, c (esquina superior izquierda, con los filtros arriba),
 *   filtros: [campo], filas: [campo], columna: campo | null, titulo (rótulo de filas),
 *   valores: [{ campo, n, op: 'average'|'count'|'sum', fmt }] }
 * Con `columna`, los valores van en filas (dataOnRows).
 * También escribe las celdas ya calculadas, para que se vea bien en la vista protegida,
 * en el celular y en programas que no refrescan. Devuelve la última fila ocupada.
 */
export function dinamica(hoja, cache, o, est) {
  const L = hoja.libro;
  const id = ++L.nDinamica;
  const iC = (n) => { const i = cache.defs.findIndex((d) => d.k.n === n); if (i < 0) throw new Error('Tabla dinámica: no existe ' + n); return i; };
  const orden = (j) => cache.defs[j].its.slice().sort((a, b) => (a.v === null ? 1 : b.v === null ? -1 : cmp(a.v, b.v)));
  const rotulo = (v) => (v === null ? '(en blanco)' : v);
  const clave = (f, j) => cache.defs[j].vistos.get(f[j] === null || f[j] === undefined || f[j] === '' ? null : String(f[j]).toLowerCase()).i;
  const calcula = (v, fs) => {
    const j = iC(v.campo);
    if (v.op === 'count') return fs.filter((f) => f[j] !== null && f[j] !== undefined && f[j] !== '').length || null;
    const ns = fs.map((f) => f[j]).filter((n) => typeof n === 'number');
    if (!ns.length) return null;
    const s = ns.reduce((a, b) => a + b, 0);
    return v.op === 'sum' ? s : s / ns.length;
  };

  const jFil = o.filas.map(iC);
  const jPag = o.filtros.map(iC);
  const jCol = o.columna ? iC(o.columna) : -1;
  const vals = o.valores.map((v) => ({ ...v, j: iC(v.campo) }));
  const r0 = o.r + (jPag.length ? jPag.length + 1 : 0);
  const c0 = o.c;

  jPag.forEach((j, i) => {
    hoja.pon(o.r + i, c0, cache.defs[j].k.n, est.filtro);
    hoja.pon(o.r + i, c0 + 1, '(Todas)', est.filtroV);
  });

  let rowItems;
  let colItems;
  let loc;
  let ult;
  const xi = (n) => (n ? `<x v="${n}"/>` : '<x/>');
  if (o.columna) {
    // valores en filas × un campo en columnas
    const cs = orden(jCol);
    hoja.pon(r0, c0, '', est.cab);
    hoja.pon(r0, c0 + 1, 'Etiquetas de columna', est.cab);
    for (let i = 2; i <= cs.length + 1; i++) hoja.pon(r0, c0 + i, '', est.cab);
    hoja.pon(r0 + 1, c0, 'Valores', est.cab);
    cs.forEach((k, i) => hoja.pon(r0 + 1, c0 + 1 + i, rotulo(k.v), est.cab));
    hoja.pon(r0 + 1, c0 + 1 + cs.length, 'Total general', est.cab);
    vals.forEach((v, i) => {
      const s = est.num(v.fmt);
      hoja.pon(r0 + 2 + i, c0, v.n, est.fila);
      cs.forEach((k, m) => hoja.pon(r0 + 2 + i, c0 + 1 + m, calcula(v, cache.filas.filter((f) => clave(f, jCol) === k.i)), s));
      hoja.pon(r0 + 2 + i, c0 + 1 + cs.length, calcula(v, cache.filas), s);
    });
    rowItems = vals.map((v, i) => (i ? `<i i="${i}">${xi(i)}</i>` : '<i><x/></i>'));
    colItems = [...cs.map((k, i) => `<i>${xi(i)}</i>`), '<i t="grand"><x/></i>'];
    ult = r0 + 1 + vals.length;
    loc = `ref="${ref(r0, c0)}:${ref(ult, c0 + 1 + cs.length)}" firstHeaderRow="1" firstDataRow="2" firstDataCol="1"`;
  } else {
    // uno o dos campos en filas × valores en columnas
    hoja.pon(r0, c0, o.titulo || 'Etiquetas de fila', est.cab);
    vals.forEach((v, i) => hoja.pon(r0, c0 + 1 + i, v.n, est.cab));
    rowItems = [];
    let r = r0 + 1;
    const linea = (txt, fs, sub, tot) => {
      hoja.pon(r, c0, txt, tot ? est.total : sub ? est.sub : est.fila);
      vals.forEach((v, i) => hoja.pon(r, c0 + 1 + i, calcula(v, fs), tot ? est.numT(v.fmt) : est.num(v.fmt)));
      r++;
    };
    orden(jFil[0]).forEach((k, i) => {
      const fs = cache.filas.filter((f) => clave(f, jFil[0]) === k.i);
      linea(rotulo(k.v), fs, false, false);
      rowItems.push(`<i>${xi(i)}</i>`);
      if (jFil.length > 1) {
        orden(jFil[1]).forEach((k2, i2) => {
          const fs2 = fs.filter((f) => clave(f, jFil[1]) === k2.i);
          if (!fs2.length) return;
          linea(rotulo(k2.v), fs2, true, false);
          rowItems.push(`<i r="1">${xi(i2)}</i>`);
        });
      }
    });
    linea('Total general', cache.filas, false, true);
    rowItems.push('<i t="grand"><x/></i>');
    colItems = vals.map((v, i) => (i ? `<i i="${i}">${xi(i)}</i>` : '<i><x/></i>'));
    ult = r - 1;
    loc = `ref="${ref(r0, c0)}:${ref(ult, c0 + vals.length)}" firstHeaderRow="${vals.length > 1 ? 0 : 1}" firstDataRow="1" firstDataCol="1"`;
  }

  const campos = cache.defs.map((d, j) => {
    const eje = jFil.includes(j) ? 'axisRow' : j === jCol ? 'axisCol' : jPag.includes(j) ? 'axisPage' : '';
    const dato = vals.some((v) => v.j === j) ? ' dataField="1"' : '';
    if (!eje) return `<pivotField${dato} showAll="0"/>`;
    const its = orden(j);
    return `<pivotField axis="${eje}"${dato} showAll="0" sortType="ascending"><items count="${its.length + 1}">${its.map((k) => `<item x="${k.i}"/>`).join('')}<item t="default"/></items></pivotField>`;
  }).join('');
  const filasX = [...jFil, ...(o.columna ? [-2] : [])];
  const colsX = o.columna ? [jCol] : [-2];
  hoja.dinamicas.push({
    id,
    cache: cache.n,
    xml: `<pivotTableDefinition xmlns="${NS}" name="${x(o.nombre)}" cacheId="${cache.n}"${o.columna ? ' dataOnRows="1"' : ''} applyNumberFormats="0" applyBorderFormats="0" applyFontFormats="0" applyPatternFormats="0" applyAlignmentFormats="0" applyWidthHeightFormats="1" dataCaption="Valores" updatedVersion="6" minRefreshableVersion="3" useAutoFormatting="1" itemPrintTitles="1" createdVersion="6" indent="0" outline="1" outlineData="1" multipleFieldFilters="0"${o.titulo ? ` rowHeaderCaption="${x(o.titulo)}"` : ''}>`
      + `<location ${loc}${jPag.length ? ` rowPageCount="${jPag.length}" colPageCount="1"` : ''}/>`
      + `<pivotFields count="${cache.defs.length}">${campos}</pivotFields>`
      + `<rowFields count="${filasX.length}">${filasX.map((j) => `<field x="${j}"/>`).join('')}</rowFields><rowItems count="${rowItems.length}">${rowItems.join('')}</rowItems>`
      + `<colFields count="${colsX.length}">${colsX.map((j) => `<field x="${j}"/>`).join('')}</colFields><colItems count="${colItems.length}">${colItems.join('')}</colItems>`
      + (jPag.length ? `<pageFields count="${jPag.length}">${jPag.map((j) => `<pageField fld="${j}" hier="-1"/>`).join('')}</pageFields>` : '')
      + `<dataFields count="${vals.length}">${vals.map((v) => `<dataField name="${x(v.n)}" fld="${v.j}"${v.op === 'sum' ? '' : ` subtotal="${v.op}"`} baseField="0" baseItem="0"${v.fmt ? ` numFmtId="${L._numFmt(v.fmt)}"` : ''}/>`).join('')}</dataFields>`
      + `<pivotTableStyleInfo name="${est.tema}" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/></pivotTableDefinition>`
  });
  return ult;
}

/* ---------------------------- Leer ---------------------------- */

/**
 * Lee un .xlsx: [{ nombre, filas: Map(fila -> Map(col -> valor)) }]. Los valores llegan
 * como número, texto o true/false (de las fórmulas se toma el resultado guardado).
 */
export async function leerXlsx(file) {
  const u8 = new Uint8Array(await file.arrayBuffer());
  if (u8[0] === 0xd0 && u8[1] === 0xcf) throw new Error('Este archivo es un Excel antiguo (.xls) o tiene contraseña. Ábrelo en Excel y guárdalo como «Libro de Excel (.xlsx)», sin contraseña.');
  if (u8[0] !== 0x50 || u8[1] !== 0x4b) throw new Error('El archivo no es un Excel (.xlsx).');
  let zip;
  try {
    zip = window.fflate.unzipSync(u8, { filter: (f) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/i.test(f.name) });
  } catch { throw new Error('El archivo de Excel está dañado o incompleto.'); }
  const dec = new TextDecoder();
  const doc = (ruta) => {
    const k = Object.keys(zip).find((n) => n.toLowerCase() === ruta.toLowerCase());
    return k ? new DOMParser().parseFromString(dec.decode(zip[k]), 'application/xml') : null;
  };
  const tags = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const libro = doc('xl/workbook.xml');
  const rels = doc('xl/_rels/workbook.xml.rels');
  if (!libro || !rels) throw new Error('El archivo no es un Excel (.xlsx).');
  const destino = {};
  tags(rels, 'Relationship').forEach((r) => { destino[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); });
  const es1904 = tags(libro, 'workbookPr').some((p) => /^(1|true)$/.test(p.getAttribute('date1904') || ''));
  // texto de <si> / <is>: todos los <t>, menos la lectura fonética (<rPh>)
  const plano = (n) => tags(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const ss = doc('xl/sharedStrings.xml');
  const textos = ss ? tags(ss, 'si').map(plano) : [];

  const hojas = tags(libro, 'sheet').map((s) => {
    const id = s.getAttributeNS(NSR, 'id') || s.getAttribute('r:id');
    const d = destino[id] ? doc(destino[id]) : null;
    const filas = new Map();
    let r = -1;
    (d ? tags(d, 'row') : []).forEach((row) => {
      r = row.hasAttribute('r') ? Number(row.getAttribute('r')) - 1 : r + 1;
      const m = new Map();
      let c = -1;
      [...row.children].forEach((cel) => {
        if (cel.localName !== 'c') return;
        const a = /^([A-Z]+)\d+$/.exec(cel.getAttribute('r') || '');
        c = a ? [...a[1]].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : c + 1;
        const t = cel.getAttribute('t');
        const hijo = (n) => [...cel.children].find((h) => h.localName === n);
        let v;
        if (t === 'inlineStr') { const is = hijo('is'); v = is ? plano(is) : ''; } else {
          const nv = hijo('v');
          if (!nv) return;
          const tx = nv.textContent;
          if (t === 's') v = textos[Number(tx)] ?? '';
          else if (t === 'str' || t === 'd') v = tx;
          else if (t === 'b') v = tx === '1';
          else if (t === 'e') v = { error: tx };
          else v = Number(tx);
        }
        if (v !== '') m.set(c, v);
      });
      if (m.size) filas.set(r, m);
    });
    return { nombre: s.getAttribute('name'), filas };
  });
  return { hojas, es1904 };
}
