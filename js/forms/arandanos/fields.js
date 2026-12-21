// Filas de cada tabla del Informecampo Arándanos.
// Los defectos siguen la tabla "Tolerancias Bulk Directo de Huerto" que Francisca
// Bastías (QC Merex) envió para arándanos (correo del 28-11-2026): una fila por
// parámetro, con el nombre que usa Gabriel Moraga en terreno cuando es distinto.
// v1.3.0: ajustado a la Norma de Calidad Merex MX-MC-01 V.01 (temporada 2026-2027,
// enviada por Gabriel el 21-12-2026): calibres de la Tabla 3, categorías de firmeza
// de la Tabla 4 y los defectos de la Tabla 9 y de la lámina «Defectos en arándanos».

export const CALIBRES = [
  { id: 'preCalibre', l: 'Pre-calibre', hint: '< 12 mm' },
  { id: 'J', l: 'J', hint: '12,1-14 mm' },
  { id: 'SJ', l: 'SJ', hint: '14,1-16 mm' },
  { id: '16UP', l: '16 UP', hint: '> 16 mm' }
];

export const CONDICION = [
  { id: 'pudricion', l: 'Pudrición blanda' },
  { id: 'micelio', l: 'Micelio' },
  { id: 'partidura', l: 'Partidura / grieta por agua' },
  { id: 'frutaBlanda', l: 'Fruta blanda' },
  { id: 'machucon', l: 'Machucón' },
  { id: 'heridaAbierta', l: 'Herida abierta' },
  { id: 'heridaCicatrizada', l: 'Herida abierta cicatrizada' },
  { id: 'desgarro', l: 'Desgarro pedicelar (pedicelo desgarrado)' },
  { id: 'deshidratacion', l: 'Deshidratación' },
  { id: 'exudacion', l: 'Exudación de jugo / rota' },
  { id: 'colapsada', l: 'Fruta colapsada' },
  { id: 'helada', l: 'Daño por helada o granizo' },
  { id: 'sobreMadura', l: 'Fruta sobre madura' },
  { id: 'otros', l: 'Otros', otros: true }
];

export const CALIDAD = [
  { id: 'tierra', l: 'Polvo / tierra' },
  { id: 'contaminacion', l: 'Contaminación / residuos / elem. extraños' },
  { id: 'insectos', l: 'Insectos' },
  { id: 'rojos', l: 'Frutos rojos (inmaduro rojo)' },
  { id: 'verdes', l: 'Frutos verdes' },
  { id: 'russet', l: 'Russet / cicatrices' },
  { id: 'pedicelo', l: 'Pedicelo (con pedicelo)' },
  { id: 'restoFloral', l: 'Resto floral' },
  { id: 'faltaPruina', l: 'Falta de pruina (bloom)' },
  { id: 'otros', l: 'Otros', otros: true }
];

// Se mide aparte (no suma al total de condición, igual que en la tabla Merex)
export const OXIDADA = [
  { id: 'pulpaOxidada', l: 'Frutos pulpa oxidada' }
];

// Curva de firmeza (FirmPro): n° de frutos por categoría (Norma MX-MC-01, Tabla 4)
export const FIRMEZA = [
  { id: 'blando', l: 'Blando', hint: 'FirmPro 0-98 · BAXLO 0-60' },
  { id: 'sensible', l: 'Sensible', hint: 'FirmPro 98-121 · BAXLO 60-65' },
  { id: 'firme', l: 'Firme', hint: 'FirmPro 121-148 · BAXLO 65-70' },
  { id: 'muyFirme', l: 'Muy firme', hint: 'FirmPro 148-182 · BAXLO 70-75' },
  { id: 'extraFirme', l: 'Extra firme', hint: 'FirmPro 182+ · BAXLO 75+' }
];
