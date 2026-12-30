import { createRng } from '@sopa/engine/rng';

/** Se guarda con cada resultado: al cambiar las reglas, aumenta. */
export const DOMINO_VERSION = 1;
export const DOMINO_GOALS = [100, 200] as const;
export type DominoGoal = (typeof DOMINO_GOALS)[number];
/** Lo que vale cada premio. */
export const BONUS = 25;

/** Las 28 fichas, del doble blanco al doble seis. Una ficha se nombra por su posición en esta lista. */
export const TILES: readonly (readonly [number, number])[] = Array.from({ length: 7 }, (_, a) => Array.from({ length: 7 - a }, (_, i) => [a, a + i] as const)).flat();
export const DOUBLE_SIX = TILES.length - 1;
export const HAND_SIZE = 7;

const faces = (tile: number): readonly [number, number] => TILES[tile] ?? [0, 0];
export const pips = (tile: number): number => faces(tile)[0] + faces(tile)[1];
export const pipsOf = (hand: readonly number[]): number => hand.reduce((sum, t) => sum + pips(t), 0);
export const isDouble = (tile: number): boolean => faces(tile)[0] === faces(tile)[1];

/** Asientos en el orden en que se juega: hacia la derecha. El 0 y el 2 son pareja; el 1 y el 3, la otra. */
export type Seat = 0 | 1 | 2 | 3;
export type Team = 0 | 1;
export const SEATS: readonly Seat[] = [0, 1, 2, 3];
export const teamOf = (seat: Seat): Team => (seat % 2 === 0 ? 0 : 1);
export const seatAfter = (seat: Seat, steps = 1): Seat => ((seat + steps) % 4) as Seat;

export type End = 'left' | 'right';
export interface Move { readonly tile: number; readonly end: End }

/** Ficha en la mesa, ya girada: `left` mira a la izquierda. */
export interface Placed { readonly tile: number; readonly left: number; readonly right: number; readonly seat: Seat }

/**
 * `domino`: alguien se quedó sin fichas. `tranque`: nadie puede jugar.
 * Los otros tres son premios.
 */
export type ScoreKind = 'domino' | 'tranque' | 'capicua' | 'paso-corrido' | 'pase-de-salida';
export interface ScoreRow {
  readonly hand: number;
  readonly team: Team;
  readonly seat: Seat;
  readonly kind: ScoreKind;
  readonly points: number;
  /** Un premio no puede ganar la partida: si llegaría a la meta, sale en la hoja pero no suma. */
  readonly counted: boolean;
}

export interface HandEnd {
  readonly kind: 'domino' | 'tranque';
  /** Quien ganó la mano: abre la siguiente. */
  readonly winner: Seat;
  /** Quien puso la última ficha. */
  readonly last: Seat;
  readonly points: number;
  readonly capicua: boolean;
}

export interface Match {
  readonly goal: DominoGoal;
  readonly bonuses: boolean;
  /** Desde 1. */
  readonly hand: number;
  readonly hands: readonly (readonly number[])[];
  /** De izquierda a derecha. */
  readonly line: readonly Placed[];
  /** Posición en `line` de la ficha de salida. */
  readonly origin: number;
  /** La última ficha puesta. */
  readonly lastTile: number | null;
  readonly turn: Seat;
  /** Pases seguidos. */
  readonly streak: number;
  /** Quienes pasaron en su último turno. */
  readonly passed: readonly boolean[];
  /** Números que cada quien demostró no tener al pasar. */
  readonly lacks: readonly (readonly number[])[];
  readonly points: readonly [number, number];
  readonly sheet: readonly ScoreRow[];
  /** La mano terminó y falta repartir la siguiente. */
  readonly end: HandEnd | null;
  readonly winner: Team | null;
  /** Aumenta con cada jugada, pase o reparto. */
  readonly step: number;
}

function deal(seed: string, hand: number): number[][] {
  const tiles = createRng(`domino|${seed}|${hand}`).shuffle(TILES.map((_, i) => i));
  return SEATS.map((s) => tiles.slice(s * HAND_SIZE, (s + 1) * HAND_SIZE).sort((a, b) => a - b));
}

const FRESH = { line: [], origin: 0, lastTile: null, streak: 0, passed: [false, false, false, false], lacks: [[], [], [], []], end: null } as const;

/** Primera mano: abre quien tenga el doble seis. */
export function createMatch(seed: string, { goal, bonuses }: Pick<Match, 'goal' | 'bonuses'>): Match {
  const hands = deal(seed, 1);
  const turn = SEATS.find((s) => hands[s]?.includes(DOUBLE_SIX)) ?? 0;
  return { ...FRESH, goal, bonuses, hand: 1, hands, turn, points: [0, 0], sheet: [], winner: null, step: 0 };
}

/** Las siguientes las abre, con la ficha que quiera, quien ganó la anterior. */
export function nextHand(match: Match, seed: string): Match {
  if (!match.end || match.winner !== null) return match;
  const hand = match.hand + 1;
  return { ...match, ...FRESH, hand, hands: deal(seed, hand), turn: match.end.winner, step: match.step + 1 };
}

/** Los números de las dos puntas, o `null` con la mesa vacía. */
export function endsOf(line: readonly Placed[]): readonly [number, number] | null {
  const [first, last] = [line[0], line.at(-1)];
  return first && last ? [first.left, last.right] : null;
}

const has = (tile: number, n: number): boolean => faces(tile).includes(n);

/** Jugadas posibles con una mano. En la salida obligada solo vale el doble seis. */
export function movesFor(hand: readonly number[], line: readonly Placed[], isFirstHand: boolean): Move[] {
  const ends = endsOf(line);
  if (!ends) return hand.filter((t) => !isFirstHand || t === DOUBLE_SIX).map((tile) => ({ tile, end: 'right' }));
  return hand.flatMap((tile): Move[] => [
    ...(has(tile, ends[0]) ? [{ tile, end: 'left' } as const] : []),
    // Con el mismo número en las dos puntas da igual el lado.
    ...(has(tile, ends[1]) && (ends[0] !== ends[1]) ? [{ tile, end: 'right' } as const] : []),
  ]);
}

export const legalMoves = (match: Match, seat: Seat): Move[] =>
  match.end ? [] : movesFor(match.hands[seat] ?? [], match.line, match.hand === 1);

function place(line: readonly Placed[], { tile, end }: Move, seat: Seat): Placed[] {
  const [a, b] = faces(tile);
  const ends = endsOf(line);
  if (!ends) return [{ tile, left: a, right: b, seat }];
  if (end === 'left') return [{ tile, left: a === ends[0] ? b : a, right: ends[0], seat }, ...line];
  return [...line, { tile, left: ends[1], right: a === ends[1] ? b : a, seat }];
}

function score(match: Match, seat: Seat, kind: ScoreKind, points: number): Match {
  const team = teamOf(seat);
  const isHand = kind === 'domino' || kind === 'tranque';
  if (!isHand && !match.bonuses) return match;
  const counted = isHand || match.points[team] + points < match.goal;
  const total = match.points[team] + (counted ? points : 0);
  return {
    ...match,
    points: team === 0 ? [total, match.points[1]] : [match.points[0], total],
    sheet: [...match.sheet, { hand: match.hand, team, seat, kind, points, counted }],
    winner: total >= match.goal ? team : match.winner,
  };
}

/** Cierra la mano: la pareja que gana se anota todo lo que quedó en las cuatro manos, también lo de su compañero. */
function closeHand(match: Match, kind: HandEnd['kind'], winner: Seat, last: Seat, capicua: boolean): Match {
  const points = match.hands.reduce((sum, h) => sum + pipsOf(h), 0);
  const closed = score({ ...match, end: { kind, winner, last, points, capicua } }, winner, kind, points);
  return capicua && closed.winner === null ? score(closed, winner, 'capicua', BONUS) : closed;
}

/** Pone una ficha. `null` si no le toca o la jugada no vale. */
export function play(match: Match, seat: Seat, move: Move): Match | null {
  if (match.end || match.turn !== seat) return null;
  if (!legalMoves(match, seat).some((m) => m.tile === move.tile && m.end === move.end)) return null;
  const before = endsOf(match.line);
  const hands = match.hands.map((h, s) => (s === seat ? h.filter((t) => t !== move.tile) : h));
  const next: Match = {
    ...match,
    hands,
    line: place(match.line, move, seat),
    origin: match.origin + (before && move.end === 'left' ? 1 : 0),
    lastTile: move.tile,
    streak: 0,
    passed: match.passed.map((p, s) => (s === seat ? false : p)),
    turn: seatAfter(seat),
    step: match.step + 1,
  };
  if (hands[seat]?.length === 0) {
    // Capicúa: la última ficha, que no es doble, servía para las dos puntas.
    const capicua = before !== null && before[0] !== before[1] && !isDouble(move.tile) && has(move.tile, before[0]) && has(move.tile, before[1]);
    return closeHand(next, 'domino', seat, seat, capicua);
  }
  if (SEATS.every((s) => legalMoves(next, s).length === 0)) {
    // Tranque: solo se comparan quien trancó y quien tiene a su derecha. El empate es de quien trancó.
    const rival = seatAfter(seat);
    const winner = pipsOf(hands[seat] ?? []) <= pipsOf(hands[rival] ?? []) ? seat : rival;
    return closeHand(next, 'tranque', winner, seat, false);
  }
  return next;
}

/** Pasa quien no puede jugar. `null` si puede: pasar teniendo ficha no está permitido. */
export function pass(match: Match): Match | null {
  const ends = endsOf(match.line);
  const seat = match.turn;
  if (match.end || !ends || legalMoves(match, seat).length > 0) return null;
  const streak = match.streak + 1;
  const next: Match = {
    ...match,
    streak,
    passed: match.passed.map((p, s) => p || s === seat),
    lacks: match.lacks.map((l, s) => (s === seat ? [...new Set([...l, ...ends])] : l)),
    turn: seatAfter(seat),
    step: match.step + 1,
  };
  const player = seatAfter(seat, 4 - streak);
  // Los otros tres pasaron y vuelve a jugar quien puso la última. Si no pudiera, sería tranque.
  if (streak === 3) return score(next, player, 'paso-corrido', BONUS);
  // La ficha de salida pasó a quien seguía, y su pareja sí tiene con qué jugar.
  if (streak === 1 && match.line.length === 1 && legalMoves(next, next.turn).length > 0) return score(next, player, 'pase-de-salida', BONUS);
  return next;
}

/**
 * Jugada de la máquina. Solo mira lo que vería una persona en esa silla: sus fichas, la mesa y quién pasó a qué.
 */
export function chooseMove(match: Match, seat: Seat): Move | null {
  const hand = match.hands[seat] ?? [];
  const [next, partner, previous] = [seatAfter(seat), seatAfter(seat, 2), seatAfter(seat, 3)];
  const lacks = (who: Seat, n: number): boolean => match.lacks[who]?.includes(n) ?? false;
  const value = (move: Move): number => {
    const rest = hand.filter((t) => t !== move.tile);
    if (rest.length === 0) return 1000;
    const line = place(match.line, move, seat);
    const [left, right] = endsOf(line) ?? [0, 0];
    let total = pips(move.tile) * 0.5 + (isDouble(move.tile) ? 4 : 0);
    for (const n of left === right ? [left] : [left, right]) {
      total += rest.filter((t) => has(t, n)).length * 2.5;
      if (lacks(next, n)) total += 4;
      if (lacks(previous, n)) total += 1.5;
      if (lacks(partner, n)) total -= 3;
    }
    if (lacks(next, left) && lacks(next, right)) total += 6;
    if (left === right && line.filter((p) => has(p.tile, left)).length === 7) {
      // Tranca: conviene si probablemente lleva menos que quien sigue.
      const seen = new Set([...line.map((p) => p.tile), ...rest]);
      const unseen = TILES.map((_, i) => i).filter((t) => !seen.has(t));
      const expected = (pipsOf(unseen) / Math.max(1, unseen.length)) * (match.hands[next]?.length ?? 0);
      total += pipsOf(rest) <= expected * 0.85 ? 30 : -30;
    }
    return total;
  };
  return legalMoves(match, seat).map((move) => ({ move, value: value(move) })).sort((a, b) => b.value - a.value)[0]?.move ?? null;
}

/** Hace lo que toca sin una persona: pasar si no hay ficha o, si la hay, jugar como la máquina. */
export function autoPlay(match: Match): Match {
  const move = chooseMove(match, match.turn);
  return (move ? play(match, match.turn, move) : pass(match)) ?? match;
}

/** Lo que ve una silla: sus fichas, y de los demás solo cuántas les quedan hasta que acaba la mano. */
export interface TableView extends Omit<Match, 'hands' | 'lacks'> {
  readonly seat: Seat;
  readonly mine: readonly number[];
  readonly counts: readonly number[];
  /** Todas las manos, solo con la mano terminada. */
  readonly reveal: readonly (readonly number[])[] | null;
}

export function viewFrom(match: Match, seat: Seat): TableView {
  const { goal, bonuses, hand, line, origin, lastTile, turn, streak, passed, points, sheet, end, winner, step, hands } = match;
  return {
    goal, bonuses, hand, line, origin, lastTile, turn, streak, passed, points, sheet, end, winner, step,
    seat, mine: hands[seat] ?? [], counts: hands.map((h) => h.length), reveal: end ? hands : null,
  };
}

/** Con quién juega la primera persona de la sala: las tres parejas posibles. */
export const PARTNERS = [1, 2, 3] as const;
export type PartnerIndex = (typeof PARTNERS)[number];

/** Qué persona, por orden en la sala, ocupa cada asiento. */
export function seating(partner: PartnerIndex): readonly [number, number, number, number] {
  const [a, b] = PARTNERS.filter((n) => n !== partner);
  return [0, a ?? 1, partner, b ?? 3];
}
