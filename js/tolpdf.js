// PDF con la tabla de tolerancias vigente de un formulario, para que Merex la
// revise y mande las correcciones (la app no permite editarla en el teléfono:
// la tabla oficial se cambia en js/forms/<id>/tolerancias.js y se publica).
import { APP_VERSION } from './config.js';
import { fechaHoraCL, safeName } from './util.js';

const NEGRO = [0, 0, 0];
const AZUL = [19, 35, 91];
const GRIS = [228, 231, 233];
const FUERTE = [[146, 208, 80], [255, 255, 0], [255, 0, 0]];
const TXT_FUERTE = [NEGRO, NEGRO, [255, 255, 255]];

async function logoDataURL() {
  try {
    const blob = await (await fetch('img/logo_merex.png')).blob();
    return await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  } catch { return null; }
}

/** Nombre legible de cada fila del formulario (p. ej. 'cond.machucon' -> 'Machucón'). */
function nombresDeFilas(form) {
  const m = {};
  for (const s of form.sections) {
    for (const f of s.items) {
      if (f.type === 'dist') for (const r of f.rows) m[`${f.k}.${r.id}`] = r.l;
      if (f.type === 'dist' && f.totalLabel) m[`${f.k}.total`] = `${f.totalLabel} (suma de la tabla)`;
    }
  }
  return m;
}

export async function tablaToleranciasPdf(form) {
  const { jsPDF } = window.jspdf;
  const { TOLERANCIAS, NIVELES, rangos } = form.tolerancias;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const W = 297;
  const nombres = nombresDeFilas(form);
  const origen = (p) => p.from.map((k) => {
    if (k === 'brix') return 'Promedio de las lecturas de Brix';
    return nombres[k] || k;
  }).join(' + ');

  doc.setLineWidth(0.2);
  function fit(text, maxW, size) {
    let s = size; doc.setFontSize(s);
    while (s > 4.5 && doc.getTextWidth(text) > maxW) { s -= 0.25; doc.setFontSize(s); }
    return text;
  }
  function cell(x, y, w, h, text, o = {}) {
    const { align = 'left', bold = false, size = 7.5, fill = null, txt = null } = o;
    if (fill) { doc.setFillColor(...fill); doc.rect(x, y, w, h, 'FD'); } else doc.rect(x, y, w, h);
    if (text === undefined || text === null || text === '') return;
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(...(txt || NEGRO));
    const t = fit(String(text), w - 2, size);
    const tx = align === 'center' ? x + w / 2 : x + 1.2;
    doc.text(t, tx, y + h / 2, { align, baseline: 'middle' });
  }
  const logo = await logoDataURL();
  let pag = 0;
  function cabecera() {
    pag += 1;
    if (logo) doc.addImage(logo, 'PNG', 12, 8, 34, 34 / 2.285);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...NEGRO);
    doc.text(`${form.tolerancias.titulo || 'TOLERANCIAS BULK DIRECTO DE HUERTO'} — ${form.title.toUpperCase()}`, W / 2, 13, { align: 'center', baseline: 'middle' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90, 90, 90);
    doc.text(`Tabla vigente en Formularios Merex v${APP_VERSION} · impresa el ${fechaHoraCL(Date.now())}`, W / 2, 19, { align: 'center', baseline: 'middle' });
    doc.line(12, 25, W - 12, 25);
    doc.setFontSize(6.5);
    doc.text(`Pág. ${pag}`, W - 12, 203, { align: 'right' });
  }
  cabecera();

  let y = 29;
  if (form.tolerancias.aviso) {
    doc.setFillColor(255, 244, 204); doc.setDrawColor(230, 170, 0);
    doc.rect(12, y, W - 24, 8, 'FD'); doc.setDrawColor(...NEGRO);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(120, 70, 0);
    doc.text(form.tolerancias.aviso, 15, y + 4, { baseline: 'middle', maxWidth: W - 30 });
    y += 11;
  }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...NEGRO);
  doc.text('Para corregir: anote en la columna «Corrección» el valor o el cambio que corresponda y devuelva esta hoja firmada.', 12, y + 1, { baseline: 'middle' });
  y += 4;

  const w = [62, 24, 24, 24, 90, 49];
  const h = 4.8;
  for (const [g, nombre] of [['cond', 'CONDICIÓN'], ['calid', 'CALIDAD']]) {
    const niv = NIVELES[g];
    if (y + h * (TOLERANCIAS[g].length + 1) > 195) { doc.addPage(); cabecera(); y = 29; }
    let x = 12;
    [[`PARÁMETROS ${nombre}`, { bold: true, fill: GRIS }], [`${niv[0]} (%)`, { bold: true, align: 'center', fill: FUERTE[0] }], [`${niv[1]} (%)`, { bold: true, align: 'center', fill: FUERTE[1] }], [`${niv[2]} (%)`, { bold: true, align: 'center', fill: FUERTE[2], txt: TXT_FUERTE[2] }], ['Se calcula con (filas del formulario)', { bold: true, fill: GRIS }], ['Corrección', { bold: true, align: 'center', fill: GRIS }]]
      .forEach(([t, o], i) => { cell(x, y, w[i], h, t, o); x += w[i]; });
    y += h;
    for (const p of TOLERANCIAS[g]) {
      const r = rangos(p);
      x = 12;
      [[p.l, { bold: !!p.total }], [r[0], { align: 'center' }], [r[1] || '–', { align: 'center' }], [r[2], { align: 'center' }], [origen(p), { size: 6.8, txt: AZUL }], ['', {}]]
        .forEach(([t, o], i) => { cell(x, y, w[i], h, t, o); x += w[i]; });
      y += h;
    }
    y += 4;
  }

  // Tabla de producto terminado (Arándanos: Norma MX-MC-01, Tabla 9): un tope por defecto.
  const TERM = form.tolerancias.TERMINADO;
  if (TERM) {
    const wt = [62, 24, 138, 49];
    for (const [g, nombre] of [['cond', 'CONDICIÓN'], ['calid', 'CALIDAD']]) {
      if (!TERM[g]) continue;
      if (y + h * (TERM[g].length + 2) > 195) { doc.addPage(); cabecera(); y = 29; }
      if (g === 'cond') {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...NEGRO);
        doc.text(`Referencia: ${form.tolerancias.TERMINADO_FUENTE || 'producto terminado'} — el informe dice «cumple / no cumple», no cambia el semáforo.`, 12, y + 1, { baseline: 'middle' });
        y += 4;
      }
      let x = 12;
      [[`PRODUCTO TERMINADO — ${nombre}`, { bold: true, fill: GRIS }], ['Tope (%)', { bold: true, align: 'center', fill: GRIS }], ['Se calcula con (filas del formulario)', { bold: true, fill: GRIS }], ['Corrección', { bold: true, align: 'center', fill: GRIS }]]
        .forEach(([t, o], i) => { cell(x, y, wt[i], h, t, o); x += wt[i]; });
      y += h;
      for (const p of TERM[g]) {
        x = 12;
        [[p.l, { bold: !!p.total }], [`${String(p.max).replace('.', ',')} %`, { align: 'center' }], [origen(p), { size: 6.8, txt: AZUL }], ['', {}]]
          .forEach(([t, o], i) => { cell(x, y, wt[i], h, t, o); x += wt[i]; });
        y += h;
      }
      y += 4;
    }
  }

  if (y + (4 + 2 * (form.tolerancias.notas || []).length) * 3.4 + 10 > 198) { doc.addPage(); cabecera(); y = 29; }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(70, 70, 70);
  const notas = [
    ...(form.tolerancias.clasifica || [
      'Cómo se clasifica: el valor se redondea a 1 decimal. Rango: hasta el límite de la primera columna = verde; hasta el de la segunda = amarillo; sobre eso = rojo.',
      '«Ausente / Presente»: cualquier valor mayor que 0 es rojo. Brix: bajo el mínimo es rojo. Filas sin dato cuentan como 0 si la tabla del formulario tiene datos.'
    ]),
    ...(form.tolerancias.notas || [])
  ];
  const lineas = notas.flatMap((n) => doc.splitTextToSize(n, W - 24));
  lineas.forEach((ln, i) => doc.text(ln, 12, y + i * 3.4, { baseline: 'middle' }));
  y += lineas.length * 3.4 + 8;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...NEGRO);
  [['Revisado por:', 12], ['Fecha:', 120], ['Firma:', 190]].forEach(([l, x]) => {
    doc.text(l, x, y, { baseline: 'middle' });
    doc.line(x + doc.getTextWidth(l) + 2, y + 1.8, x + (x === 12 ? 100 : x === 120 ? 62 : 95), y + 1.8);
  });

  const filename = `Tolerancias_${safeName(form.title.replace('Informecampo ', ''))}_v${APP_VERSION}.pdf`;
  return { blob: doc.output('blob'), filename };
}
