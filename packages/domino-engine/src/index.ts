import { createRng } from '@sopa/engine/rng';

/** Se guarda con cada resultado: al cambiar las reglas, aumenta. */
export const DOMINO_VERSION = 2;
export const DOMINO_GOALS = [100, 150, 200] as const;
export type DominoGoal = (typeof DOMINO_GOALS)[number];
/** Lo que vale cada premio. */
export const BONUS = 30;

/** Las 28 fichas, del doble blanco al doble seis. Una ficha se nombra por su posición en esta lista. */
export const TILES: readonly (readonly [number, number])[] = Array.from({ length: 7 }, (_, a) => Array.from({ length: 7 - a }, (_, i) => [a, a + i] as const)).flat();
export const DOUBLE_SIX = TILES.length - 1;

const faces = (tile: number): readonly [number, number] => TILES[tile] ?? [0, 0];
export const pips = (tile: number): number => faces(tile)[0] + faces(tile)[1];
export const pipsOf = (hand: readonly number[]): number => hand.reduce((sum, t) => sum + pips(t), 0);
export const isDouble = (tile: number): boolean => faces(tile)[0] === faces(tile)[1];

/**
 * `domino`: alguien se quedó sin fichas. `tranque`: nadie puede jugar. `cincos`: las puntas suman un múltiplo de cinco.
 * Los otros tres son premios.
 */
export type ScoreKind = 'domino' | 'tranque' | 'cincos' | Bonus;
export type Bonus = 'capicua' | 'paso-corrido' | 'pase-de-salida';

export const DOMINO_MODES = ['parejas', 'pintintin', 'todos', 'mano', 'americano'] as const;
export type DominoMode = (typeof DOMINO_MODES)[number];

export interface ModeRules {
  readonly seats: 2 | 3 | 4;
  /** Fichas por persona. */
  readonly hand: number;
  /** Las sillas de frente juegan juntas. */
  readonly pairs: boolean;
  /** Quien no lleva roba del pozo. Sin pozo, las fichas que sobran quedan fuera. */
  readonly draw: boolean;
  /** Se anota al dejar las puntas en múltiplo de cinco, y el primer doble abre en cruz. */
  readonly fives: boolean;
  readonly goal: DominoGoal;
  readonly bonuses: readonly Bonus[];
}

export const RULES: Readonly<Record<DominoMode, ModeRules>> = {
  parejas: { seats: 4, hand: 7, pairs: true, draw: false, fives: false, goal: 200, bonuses: ['capicua', 'paso-corrido', 'pase-de-salida'] },
  pintintin: { seats: 3, hand: 7, pairs: false, draw: false, fives: false, goal: 150, bonuses: ['capicua', 'paso-corrido', 'pase-de-salida'] },
  todos: { seats: 4, hand: 7, pairs: false, draw: false, fives: false, goal: 200, bonuses: ['capicua', 'paso-corrido'] },
  mano: { seats: 2, hand: 7, pairs: false, draw: true, fives: false, goal: 100, bonuses: ['capicua'] },
  americano: { seats: 4, hand: 5, pairs: false, draw: true, fives: true, goal: 150, bonuses: [] },
};

/** Asientos en el orden en que se juega: hacia la derecha. */
export type Seat = 0 | 1 | 2 | 3;
const ALL_SEATS: readonly Seat[] = [0, 1, 2, 3];
export const seatsOf = (mode: DominoMode): readonly Seat[] => ALL_SEATS.slice(0, RULES[mode].seats);
export const seatAfter = (mode: DominoMode, seat: Seat, steps = 1): Seat => ((seat + steps) % RULES[mode].seats) as Seat;
/** Para quién anota cada silla: su pareja o, si juega por su cuenta, ella misma. */
export const sideOf = (mode: DominoMode, seat: Seat): number => (RULES[mode].pairs ? seat % 2 : seat);

export type End = 'left' | 'right' | 'up' | 'down';
export interface Move { readonly tile: number; readonly end: End }

/** Ficha en la mesa, ya girada: `left` mira a la izquierda. En los brazos de la cruz, `left` es la que toca al doble. */
export interface Placed { readonly tile: number; readonly left: number; readonly right: number; readonly seat: Seat }

/** Lo que hay puesto en la mesa. */
export interface Chain {
  /** De izquierda a derecha. */
  readonly line: readonly Placed[];
  /** Posición en `line` de la ficha de salida. */
  readonly origin: number;
  /** Americano: el primer doble. Con ficha a los dos lados, también se juega por arriba y por abajo. */
  readonly spinner: number | null;
  readonly up: readonly Placed[];
  readonly down: readonly Placed[];
}

export interface ScoreRow {
  readonly hand: number;
  readonly team: number;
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

export interface MatchConfig {
  readonly mode: DominoMode;
  readonly goal: DominoGoal;
  readonly bonuses: boolean;
}

export interface Match extends MatchConfig, Chain {
  /** Desde 1. */
  readonly hand: number;
  readonly hands: readonly (readonly number[])[];
  /** Fichas por robar. */
  readonly pozo: readonly number[];
  /** Fichas robadas en este turno. */
  readonly drawn: number;
  /** Ficha con la que hay que salir. `null`: con la que se quiera. */
  readonly opener: number | null;
  /** La última ficha puesta. */
  readonly lastTile: number | null;
  readonly turn: Seat;
  /** Pases seguidos. */
  readonly streak: number;
  /** Quienes pasaron en su último turno. */
  readonly passed: readonly boolean[];
  /** Números que cada quien demostró no tener al pasar o robar. */
  readonly lacks: readonly (readonly number[])[];
  /** Por pareja o por persona. */
  readonly points: readonly number[];
  readonly sheet: readonly ScoreRow[];
  /** La mano terminó y falta repartir la siguiente. */
  readonly end: HandEnd | null;
  readonly winner: number | null;
  /** Aumenta con cada jugada, robo, pase o reparto. */
  readonly step: number;
}

function fresh(mode: DominoMode, seed: string, hand: number) {
  const { hand: size, draw } = RULES[mode];
  const seats = seatsOf(mode);
  const tiles = createRng(`domino|${seed}|${hand}`).shuffle(TILES.map((_, i) => i));
  return {
    hand,
    hands: seats.map((s) => tiles.slice(s * size, (s + 1) * size).sort((a, b) => a - b)),
    pozo: draw ? tiles.slice(seats.length * size) : [],
    line: [], origin: 0, spinner: null, up: [], down: [],
    drawn: 0, lastTile: null, streak: 0, passed: seats.map(() => false), lacks: seats.map(() => []), end: null,
  };
}

/** Primera mano: abre el doble más alto que se repartió o, si no salió ninguno, la ficha que más pesa. */
export function createMatch(seed: string, { mode, goal, bonuses }: MatchConfig): Match {
  const dealt = fresh(mode, seed, 1);
  const weight = (t: number): number => (isDouble(t) ? 100 : 0) + pips(t);
  const opener = dealt.hands.flat().reduce((best, t) => (weight(t) > weight(best) ? t : best));
  const turn = seatsOf(mode).find((s) => dealt.hands[s]?.includes(opener)) ?? 0;
  return { ...dealt, mode, goal, bonuses, opener, turn, points: [...new Set(seatsOf(mode).map((s) => sideOf(mode, s)))].map(() => 0), sheet: [], winner: null, step: 0 };
}

/** Las siguientes las abre, con la ficha que quiera, quien ganó la anterior. */
export function nextHand(match: Match, seed: string): Match {
  if (!match.end || match.winner !== null) return match;
  return { ...match, ...fresh(match.mode, seed, match.hand + 1), opener: null, turn: match.end.winner, step: match.step + 1 };
}

/** Partidas guardadas cuando solo se jugaba en parejas. */
export function upgradeMatch(match: Match): Match {
  const isOld = !('mode' in match);
  return isOld ? { ...(match as Match), mode: 'parejas', pozo: [], drawn: 0, opener: (match as Match).hand === 1 ? DOUBLE_SIX : null, spinner: null, up: [], down: [] } : match;
}

export interface OpenEnd {
  readonly end: End;
  readonly value: number;
  /** Lo que suma en el americano: un doble en la punta cuenta por sus dos caras. */
  readonly weight: number;
}

/** Por dónde se puede jugar. Vacío con la mesa vacía. */
export function endsOf({ line, spinner, up, down }: Omit<Chain, 'origin'>): readonly OpenEnd[] {
  const [first, last] = [line[0], line.at(-1)];
  if (!first || !last) return [];
  const open = (end: End, tile: number, value: number): OpenEnd => ({ end, value, weight: isDouble(tile) ? value * 2 : value });
  const ends = [open('left', first.tile, first.left), open('right', last.tile, last.right)];
  const center = line.find((p) => p.tile === spinner);
  if (!center || center === first || center === last) return ends;
  const [top, bottom] = [up.at(-1), down.at(-1)];
  return [
    ...ends,
    top ? open('up', top.tile, top.right) : { end: 'up', value: center.left, weight: 0 },
    bottom ? open('down', bottom.tile, bottom.right) : { end: 'down', value: center.left, weight: 0 },
  ];
}

/** Americano: lo que suman las puntas. Una sola ficha cuenta una vez, también si es doble. */
export function sumOf(chain: Chain): number {
  const [only] = chain.line;
  if (chain.line.length === 1 && only) return pips(only.tile);
  return endsOf(chain).reduce((sum, e) => sum + e.weight, 0);
}

const has = (tile: number, n: number): boolean => faces(tile).includes(n);

/** Jugadas posibles con una mano. */
export function movesFor(hand: readonly number[], table: Chain & { readonly opener: number | null; readonly mode: DominoMode }): Move[] {
  const ends = endsOf(table);
  if (ends.length === 0) return hand.filter((t) => table.opener === null || t === table.opener).map((tile) => ({ tile, end: 'right' }));
  // Con el mismo número en las dos puntas da igual el lado, salvo en el americano, donde cambia la suma.
  const useful = RULES[table.mode].fives ? ends : ends.filter((e, i) => ends.findIndex((o) => o.value === e.value) === i);
  return hand.flatMap((tile) => useful.filter((e) => has(tile, e.value)).map(({ end }) => ({ tile, end })));
}

export const legalMoves = (match: Match, seat: Seat): Move[] => (match.end ? [] : movesFor(match.hands[seat] ?? [], match));

/** La mesa tras una jugada que encaja. */
export function place(chain: Chain & { readonly mode: DominoMode }, { tile, end }: Move, seat: Seat): Chain {
  const { line, origin, up, down } = chain;
  const [a, b] = faces(tile);
  const spinner = chain.spinner ?? (RULES[chain.mode].fives && isDouble(tile) ? tile : null);
  const target = endsOf(chain).find((e) => e.end === end);
  if (!target) return { line: [{ tile, left: a, right: b, seat }], origin: 0, spinner, up, down };
  const outward: Placed = { tile, left: target.value, right: a === target.value ? b : a, seat };
  switch (end) {
    case 'left': return { line: [{ ...outward, left: outward.right, right: outward.left }, ...line], origin: origin + 1, spinner, up, down };
    case 'right': return { line: [...line, outward], origin, spinner, up, down };
    case 'up': return { line, origin, spinner, up: [...up, outward], down };
    case 'down': return { line, origin, spinner, up, down: [...down, outward] };
  }
}

const isBonus = (kind: ScoreKind): kind is Bonus => kind === 'capicua' || kind === 'paso-corrido' || kind === 'pase-de-salida';

function score(match: Match, seat: Seat, kind: ScoreKind, points: number): Match {
  const team = sideOf(match.mode, seat);
  if (isBonus(kind) && !(match.bonuses && RULES[match.mode].bonuses.includes(kind))) return match;
  const before = match.points[team] ?? 0;
  const counted = !isBonus(kind) || before + points < match.goal;
  return {
    ...match,
    points: counted ? match.points.map((p, i) => (i === team ? before + points : p)) : match.points,
    sheet: [...match.sheet, { hand: match.hand, team, seat, kind, points, counted }],
  };
}

/** Quien llegó a la meta. En el americano pueden pasarla varias personas: gana la que más tenga y, si empatan, se juega otra mano. */
function winnerOf({ points, goal }: Match): number | null {
  const best = Math.max(...points);
  return best >= goal && points.filter((p) => p === best).length === 1 ? points.indexOf(best) : null;
}

/** Cierra la mano: quien gana se anota lo que quedó en todas las manos, también lo de su compañero. */
function closeHand(match: Match, kind: HandEnd['kind'], winner: Seat, last: Seat, capicua: boolean): Match {
  const all = match.hands.reduce((sum, h) => sum + pipsOf(h), 0);
  // Americano: lo de los demás menos lo propio, redondeado a cincos.
  const points = RULES[match.mode].fives ? Math.max(0, Math.round((all - 2 * pipsOf(match.hands[winner] ?? [])) / 5) * 5) : all;
  const closed = score({ ...match, end: { kind, winner, last, points, capicua } }, winner, kind, points);
  const done = { ...closed, winner: winnerOf(closed) };
  return capicua && done.winner === null ? score(done, winner, 'capicua', BONUS) : done;
}

/** Si nadie puede jugar ni robar, la mano se tranca. */
function closeIfBlocked(match: Match, last: Seat): Match {
  const { mode, hands, pozo } = match;
  if (pozo.length > 0 || seatsOf(mode).some((s) => legalMoves(match, s).length > 0)) return match;
  const { pairs, seats } = RULES[mode];
  // En parejas solo se comparan quien trancó y quien tiene a su derecha; por libre, toda la mesa. El empate es de quien trancó o de quien le sigue.
  const rivals = Array.from({ length: pairs ? 2 : seats }, (_, i) => seatAfter(mode, last, i));
  const winner = rivals.reduce((best, s) => (pipsOf(hands[s] ?? []) < pipsOf(hands[best] ?? []) ? s : best));
  return closeHand(match, 'tranque', winner, last, false);
}

/** Pone una ficha. `null` si no le toca o la jugada no vale. */
export function play(match: Match, seat: Seat, move: Move): Match | null {
  if (match.end || match.turn !== seat) return null;
  if (!legalMoves(match, seat).some((m) => m.tile === move.tile && m.end === move.end)) return null;
  const before = endsOf(match);
  const hands = match.hands.map((h, s) => (s === seat ? h.filter((t) => t !== move.tile) : h));
  let next: Match = {
    ...match,
    ...place(match, move, seat),
    hands,
    lastTile: move.tile,
    drawn: 0,
    streak: 0,
    passed: match.passed.map((p, s) => (s === seat ? false : p)),
    turn: seatAfter(match.mode, seat),
    step: match.step + 1,
  };
  if (RULES[match.mode].fives) {
    const sum = sumOf(next);
    if (sum > 0 && sum % 5 === 0) next = score(next, seat, 'cincos', sum);
  }
  if (hands[seat]?.length === 0) {
    // Capicúa: la última ficha, que no es doble, servía para las dos puntas.
    const [left, right] = before;
    const capicua = left !== undefined && right !== undefined && left.value !== right.value && !isDouble(move.tile) && has(move.tile, left.value) && has(move.tile, right.value);
    return closeHand(next, 'domino', seat, seat, capicua);
  }
  return closeIfBlocked(next, seat);
}

/** ¿Tiene que robar quien juega? */
export const mustDraw = (match: Match): boolean => !match.end && match.pozo.length > 0 && legalMoves(match, match.turn).length === 0;

const learn = (match: Match, seat: Seat): readonly number[] => [...new Set([...(match.lacks[seat] ?? []), ...endsOf(match).map((e) => e.value)])];

/** Roba una ficha del pozo. `null` si puede jugar o no quedan. */
export function draw(match: Match): Match | null {
  const [tile, ...pozo] = match.pozo;
  const seat = match.turn;
  if (tile === undefined || !mustDraw(match)) return null;
  const next: Match = {
    ...match,
    pozo,
    hands: match.hands.map((h, s) => (s === seat ? [...h, tile].sort((a, b) => a - b) : h)),
    drawn: match.drawn + 1,
    // La ficha nueva puede ser de cualquier número: lo que se sabía de su mano ya no vale.
    lacks: match.lacks.map((l, s) => (s === seat ? [] : l)),
    step: match.step + 1,
  };
  const last = [...match.line, ...match.up, ...match.down].find((p) => p.tile === match.lastTile)?.seat ?? seat;
  return closeIfBlocked(next, last);
}

/** Pasa quien no puede jugar ni robar. `null` si puede: pasar teniendo ficha no está permitido. */
export function pass(match: Match): Match | null {
  const seat = match.turn;
  const { mode } = match;
  const { seats, pairs } = RULES[mode];
  if (match.end || match.line.length === 0 || match.pozo.length > 0 || legalMoves(match, seat).length > 0) return null;
  const streak = match.streak + 1;
  const next: Match = {
    ...match,
    streak,
    drawn: 0,
    passed: match.passed.map((p, s) => p || s === seat),
    lacks: match.lacks.map((l, s) => (s === seat ? learn(match, seat) : l)),
    turn: seatAfter(mode, seat),
    step: match.step + 1,
  };
  const player = seatAfter(mode, seat, seats - streak);
  if (match.line.length === 1) {
    // La ficha de salida: en parejas se premia que pase quien sigue si el compañero sí lleva; por libre, cada rival que pase.
    if (!pairs || (streak === 1 && legalMoves(next, next.turn).length > 0)) {
      const paid = score(next, player, 'pase-de-salida', BONUS);
      if (paid !== next) return paid;
    }
  }
  // Los demás pasaron y vuelve a jugar quien puso la última. Si no pudiera, sería tranque.
  return streak === seats - 1 ? score(next, player, 'paso-corrido', BONUS) : next;
}

/**
 * Jugada de la máquina. Solo mira lo que vería una persona en esa silla: sus fichas, la mesa y quién pasó a qué.
 */
export function chooseMove(match: Match, seat: Seat): Move | null {
  const { mode } = match;
  const { pairs, fives, seats } = RULES[mode];
  const hand = match.hands[seat] ?? [];
  const [next, previous] = [seatAfter(mode, seat), seatAfter(mode, seat, seats - 1)];
  const partner = pairs ? seatAfter(mode, seat, 2) : null;
  const lacks = (who: Seat | null, n: number): boolean => who !== null && (match.lacks[who]?.includes(n) ?? false);
  const value = (move: Move): number => {
    const rest = hand.filter((t) => t !== move.tile);
    if (rest.length === 0) return 1000;
    const chain = place(match, move, seat);
    const values = [...new Set(endsOf(chain).map((e) => e.value))];
    let total = pips(move.tile) * 0.5 + (isDouble(move.tile) ? 4 : 0);
    for (const n of values) {
      total += rest.filter((t) => has(t, n)).length * 2.5;
      if (lacks(next, n)) total += 4;
      if (previous !== next && lacks(previous, n)) total += 1.5;
      if (lacks(partner, n)) total -= 3;
    }
    if (values.every((n) => lacks(next, n))) total += 6;
    if (fives) {
      const sum = sumOf(chain);
      if (sum % 5 === 0) total += sum * 1.5;
    }
    const played = [...chain.line, ...chain.up, ...chain.down].map((p) => p.tile);
    const [only] = values;
    if (match.pozo.length === 0 && values.length === 1 && only !== undefined && played.filter((t) => has(t, only)).length === 7) {
      // Tranca: conviene si probablemente lleva menos que los demás.
      const seen = new Set([...played, ...rest]);
      const unseen = TILES.map((_, i) => i).filter((t) => !seen.has(t));
      const rivals = pairs ? [next] : seatsOf(mode).filter((s) => s !== seat);
      const least = Math.min(...rivals.map((s) => match.hands[s]?.length ?? 0));
      total += pipsOf(rest) <= (pipsOf(unseen) / Math.max(1, unseen.length)) * least * 0.85 ? 30 : -30;
    }
    return total;
  };
  return legalMoves(match, seat).map((move) => ({ move, value: value(move) })).sort((a, b) => b.value - a.value)[0]?.move ?? null;
}

/** Hace lo que toca sin una persona: jugar como la máquina o, si no hay ficha, robar o pasar. */
export function autoPlay(match: Match): Match {
  const move = chooseMove(match, match.turn);
  return (move ? play(match, match.turn, move) : (draw(match) ?? pass(match))) ?? match;
}

/** Lo que ve una silla: sus fichas, y de los demás y del pozo solo cuántas quedan hasta que acaba la mano. */
export interface TableView extends Omit<Match, 'hands' | 'lacks' | 'pozo'> {
  readonly seat: Seat;
  readonly mine: readonly number[];
  readonly counts: readonly number[];
  readonly pozo: number;
  /** Todas las manos, solo con la mano terminada. */
  readonly reveal: readonly (readonly number[])[] | null;
}

export function viewFrom(match: Match, seat: Seat): TableView {
  const { mode, goal, bonuses, hand, line, origin, spinner, up, down, drawn, opener, lastTile, turn, streak, passed, points, sheet, end, winner, step, hands, pozo } = match;
  return {
    // La ficha de salida solo la conoce quien la tiene.
    mode, goal, bonuses, hand, line, origin, spinner, up, down, drawn, opener: turn === seat ? opener : null, lastTile, turn, streak, passed, points, sheet, end, winner, step,
    seat, mine: hands[seat] ?? [], counts: hands.map((h) => h.length), pozo: pozo.length, reveal: end ? hands : null,
  };
}

/** Con quién juega la primera persona de la sala: las tres parejas posibles. */
export const PARTNERS = [1, 2, 3] as const;
export type PartnerIndex = (typeof PARTNERS)[number];

/** Qué persona, por orden en la sala, ocupa cada asiento. */
export function seating(mode: DominoMode, partner: PartnerIndex): readonly number[] {
  if (!RULES[mode].pairs) return seatsOf(mode);
  const [a, b] = PARTNERS.filter((n) => n !== partner);
  return [0, a ?? 1, partner, b ?? 3];
}
