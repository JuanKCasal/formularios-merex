// Filas de cada tabla del Informecampo Arándanos.
// Los defectos siguen la tabla "Tolerancias Bulk Directo de Huerto" que Francisca
// Bastías (QC Merex) envió para arándanos (correo del 28-11-2026): una fila por
// parámetro, con el nombre que usa Gabriel Moraga en terreno cuando es distinto.

export const CALIBRES = [
  { id: 'J', l: 'J', hint: '12-13,9 mm' },
  { id: 'SJ', l: 'SJ', hint: '14-15,9 mm' },
  { id: '16UP', l: '16 UP', hint: '16 mm o más' }
];

export const CONDICION = [
  { id: 'pudricion', l: 'Pudrición blanca / micelio' },
  { id: 'partidura', l: 'Partidura / grieta por agua' },
  { id: 'frutaBlanda', l: 'Fruta blanda' },
  { id: 'machucon', l: 'Machucón' },
  { id: 'heridaAbierta', l: 'Herida abierta' },
  { id: 'desgarro', l: 'Desgarro pedicelar (pedicelo desgarrado)' },
  { id: 'deshidratacion', l: 'Deshidratación' },
  { id: 'exudacion', l: 'Exudación / rota (colapsado)' },
  { id: 'sobreMadura', l: 'Fruta sobre madura' },
  { id: 'otros', l: 'Otros', otros: true }
];

export const CALIDAD = [
  { id: 'tierra', l: 'Polvo / tierra' },
  { id: 'contaminacion', l: 'Contaminación / residuos / elem. extraños' },
  { id: 'insectos', l: 'Insectos' },
  { id: 'rojos', l: 'Frutos rojos (inmaduro rojo)' },
  { id: 'verdes', l: 'Frutos verdes' },
  { id: 'russet', l: 'Russet / herida cicatrizada' },
  { id: 'pedicelo', l: 'Pedicelo (con pedicelo)' },
  { id: 'preCalibre', l: 'Pre-calibre' },
  { id: 'restoFloral', l: 'Resto floral' },
  { id: 'faltaPruina', l: 'Falta de pruina (bloom)' },
  { id: 'otros', l: 'Otros', otros: true }
];

// Se mide aparte (no suma al total de condición, igual que en la tabla Merex)
export const OXIDADA = [
  { id: 'pulpaOxidada', l: 'Frutos pulpa oxidada' }
];

// Curva de firmeza (máquina): n° de frutos por categoría
export const FIRMEZA = [
  { id: 'blanda', l: 'Blanda' },
  { id: 'firme', l: 'Firme' },
  { id: 'muyFirme', l: 'Muy firme' },
  { id: 'ultraFirme', l: 'Ultra firme' }
];
