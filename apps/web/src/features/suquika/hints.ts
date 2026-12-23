import { colOf, rowOf } from '@sopa/sudoku-engine';
import type { Step } from '@sopa/sudoku-engine';

/** Explica el siguiente razonamiento sin dar el número cuando basta con señalar dónde mirar. */
export function describeStep({ technique, cells: [first = 0], digits }: Step): string {
  const list = digits.join(', ').replace(/, (\d)$/, ' y $1');
  switch (technique) {
    case 'naked-single': return `Casilla única: en la fila ${rowOf(first) + 1}, columna ${colOf(first) + 1} solo cabe un número.`;
    case 'hidden-single': return `Sitio único: el ${list} solo puede ir en la casilla marcada de su fila, columna o bloque.`;
    case 'pointing': return `Candidatos alineados: en su bloque, el ${list} solo cabe en las casillas marcadas. Descártalo en el resto de esa línea.`;
    case 'box-line': return `Línea y bloque: en su línea, el ${list} solo cabe en las casillas marcadas. Descártalo en el resto del bloque.`;
    case 'naked-pair': return `Pareja: las dos casillas marcadas se reparten ${list}. Descártalos en el resto de su grupo.`;
    case 'hidden-pair': return `Pareja oculta: ${list} solo caben en las dos casillas marcadas. Ahí no va nada más.`;
    case 'naked-triple': return `Trío: las tres casillas marcadas se reparten ${list}. Descártalos en el resto de su grupo.`;
    case 'hidden-triple': return `Trío oculto: ${list} solo caben en las tres casillas marcadas. Ahí no va nada más.`;
    case 'x-wing': return `X-Wing: el ${list} forma un rectángulo en las casillas marcadas. Descártalo en el resto de esas líneas.`;
    case 'swordfish': return `Pez espada: el ${list} se reparte en tres líneas por las casillas marcadas. Descártalo en las líneas que las cruzan.`;
    case 'xy-wing': return `XY-Wing: con las tres casillas marcadas, el ${list} se descarta donde se cruzan las dos puntas.`;
  }
}
