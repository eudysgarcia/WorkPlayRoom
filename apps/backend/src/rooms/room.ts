import { clueKey, CrosswordError, publicView, wordScore } from '@sopa/crossword-engine';
import { checkSelection, EngineError, wordPoints } from '@sopa/engine';
import { inPlace } from '@sopa/fifteen-engine';
import {
  CLOSE_CODES, ERROR_MESSAGES, MAX_PLAYERS, MIN_PLAYERS, serverEvent, SUQUIKA_POINTS,
} from '@sopa/shared';
import type {
  ClientPayload, CreateRoomInput, ErrorCode, FinishReason, GameId, PlayerGameView, PlayerView, Profile, ProgressRow, Reaction,
  RoomConfig, RoomPreview, RoomView, SelectRejection, ServerEvent,
} from '@sopa/shared';
import { MAX_MISTAKES, SudokuError } from '@sopa/sudoku-engine';
import { BingoMatch, newBingoState } from './bingo-match';
import { dealBoards } from './deal';
import { rankPlayers, rankTable } from './ranking';
import type { RoomSettings } from './settings';
import { moveTiles, newSlides } from './slide-match';
import { RULES } from '@sopa/domino-engine';
import { DominoMatch, newDominoState } from './domino-match';
import { isBingo, isCrossword, isSudoku, progressOf, transition } from './state';
import type { BoardMap, GameState, PlayerState, RoomState } from './state';
import { newStopState, StopMatch } from './stop-match';

/** Lo que el adaptador debe hacer después de una operación, en orden. */
export type Effect =
  | { kind: 'send'; to: string | 'all'; event: ServerEvent }
  | { kind: 'disconnect'; playerId: string; code: number }
  | { kind: 'boards-changed' }
  | { kind: 'save-results' }
  | { kind: 'destroy'; reason: 'expired' | 'empty' };

/** Margen para que el reproductor cargue en todos los equipos antes de que la canción empiece. */
export const MUSIC_LEAD_MS = 3000;

/** Los sudokus y crucigramas se resuelven más despacio que una sopa de letras. */
const RACE_FACTOR: Readonly<Record<GameId, number>> = { 'sopa-boba': 1, suquika: 3, cruzao: 2, termine: 1, bingo: 1, quince: 2, domino: 1 };
/** Los tableros grandes de Quince piden cientos o miles de movimientos. */
/** Las de unas veinte partidas seguidas en la misma sala. */
const MAX_SEEN_CLUES = 400;
const raceFactor = (config: RoomConfig): number =>
  config.game !== 'quince' || config.size <= 5 ? RACE_FACTOR[config.game] : config.size <= 7 ? 4 : 6;

export class RoomError extends Error {
  constructor(readonly code: ErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'RoomError';
  }
}

export function createRoomState(
  code: string,
  input: CreateRoomInput,
  host: Profile & { id: string },
  now: number,
): RoomState {
  return {
    code,
    name: input.name,
    status: 'WAITING',
    hostId: host.id,
    config: input.config,
    // El creador ocupa su sitio desde ya; tiene el margen de reconexión para abrir el socket.
    players: [{ ...newPlayer(host), connected: false, disconnectedAt: now }],
    game: null,
    results: null,
    kicked: [],
    emptySince: now,
    closesAt: null,
    music: null,
    seenClues: [],
  };
}

function newPlayer(profile: Profile & { id: string }): PlayerState {
  return {
    id: profile.id,
    nickname: profile.nickname,
    avatar: profile.avatar,
    ready: false,
    connected: true,
    disconnectedAt: null,
    status: 'active',
    found: [],
    placed: [],
    missed: [],
    solved: [],
    valid: 0,
    score: 0,
    lastFoundMs: 0,
    finishedMs: null,
    wantsRematch: false,
  };
}

/**
 * Reglas de una sala. No conoce Cloudflare, sockets ni el reloj: recibe `now` y acumula efectos,
 * de modo que se puede probar entera de forma determinista.
 */
export class Room {
  private effects: Effect[] = [];

  constructor(
    readonly state: RoomState,
    public boards: BoardMap,
    private readonly settings: RoomSettings,
    private readonly randomId: () => string,
  ) {}

  takeEffects(): Effect[] {
    const out = this.effects;
    this.effects = [];
    return out;
  }

  // ── Entrada y salida ────────────────────────────────────────────────────────

  blockedReason(playerId: string | null): RoomPreview['blocked'] {
    const { status, players, kicked, config, results } = this.state;
    if (playerId && kicked.includes(playerId)) return 'KICKED';
    const seat = players.find((p) => p.id === playerId);
    if (seat && seat.status !== 'abandoned') return null;
    if (status === 'COUNTDOWN' || status === 'PLAYING' || status === 'CANCELLED') return 'GAME_IN_PROGRESS';
    // En resultados solo puede volver quien jugó esa partida.
    if (status === 'FINISHED' && !results?.rows.some((r) => r.playerId === playerId)) return 'GAME_IN_PROGRESS';
    if (!seat && players.length >= config.maxPlayers) return 'ROOM_FULL';
    return null;
  }

  /** Entrar por primera vez o recuperar el asiento; nunca duplica la participación. */
  join(profile: Profile & { id: string }, now: number): void {
    const blocked = this.blockedReason(profile.id);
    if (blocked) throw new RoomError(blocked);
    const { players } = this.state;
    let player = this.find(profile.id);
    if (player) {
      const inGame = this.state.status === 'PLAYING' || this.state.status === 'COUNTDOWN';
      if (!inGame) {
        player.nickname = profile.nickname;
        player.avatar = profile.avatar;
        if (player.status === 'abandoned') player.status = 'active';
      }
      player.connected = true;
      player.disconnectedAt = null;
    } else {
      player = newPlayer(profile);
      players.push(player);
    }
    if (!this.find(this.state.hostId)) this.state.hostId = player.id;
    this.state.emptySince = null;
    this.refreshReadiness();
    this.send(player.id, serverEvent('session:resume', {
      you: player.id,
      room: this.view(),
      game: this.gameView(player),
      startsAt: this.state.status === 'COUNTDOWN' ? (this.state.game?.startsAt ?? null) : null,
      serverNow: now,
    }));
    this.send('all', serverEvent('player:connected', { playerId: player.id }));
    this.broadcastRoom();
  }

  disconnect(playerId: string, now: number): void {
    const player = this.find(playerId);
    if (!player?.connected) return;
    player.connected = false;
    player.disconnectedAt = now;
    this.noteEmptiness(now);
    this.refreshReadiness();
    this.send('all', serverEvent('player:disconnected', { playerId, graceMs: this.settings.reconnectGraceMs }));
    this.broadcastRoom();
    this.stopMatch()?.presenceChanged(now);
  }

  leave(playerId: string, now: number): void {
    if (!this.find(playerId)) return;
    this.effects.push({ kind: 'disconnect', playerId, code: CLOSE_CODES.left });
    this.dropPlayer(playerId, now);
  }

  kick(byId: string, targetId: string, now: number): void {
    this.requireHost(byId);
    this.requireStatus('WAITING', 'READY');
    if (targetId === byId || !this.find(targetId)) throw new RoomError('INVALID_STATE');
    this.state.kicked.push(targetId);
    this.send(targetId, serverEvent('room:closed', { reason: 'kicked' }));
    this.effects.push({ kind: 'disconnect', playerId: targetId, code: CLOSE_CODES.rejected });
    this.dropPlayer(targetId, now);
  }

  // ── Sala de espera ──────────────────────────────────────────────────────────

  update(byId: string, change: ClientPayload<'room:update'>): void {
    this.requireHost(byId);
    this.requireStatus('WAITING', 'READY');
    // Cada sala es de un juego de principio a fin.
    if (change.config && change.config.game !== this.state.config.game) throw new RoomError('INVALID_STATE');
    // Dominó: a un modo de menos sillas no se pasa con gente de más.
    if (change.config?.game === 'domino' && this.state.players.length > RULES[change.config.style].seats) throw new RoomError('INVALID_STATE');
    if (change.name !== undefined) this.state.name = change.name;
    if (change.config !== undefined) {
      const maxPlayers = Math.min(MAX_PLAYERS, Math.max(change.config.maxPlayers, this.state.players.length));
      this.state.config = { ...change.config, maxPlayers };
    }
    this.broadcastRoom();
  }

  setReady(playerId: string, ready: boolean): void {
    this.requireStatus('WAITING', 'READY');
    this.require(playerId).ready = ready;
    this.refreshReadiness();
    this.broadcastRoom();
  }

  start(byId: string, now: number): void {
    this.requireHost(byId);
    if (this.state.status === 'WAITING') throw new RoomError('NOT_READY');
    this.requireStatus('READY');
    const { config, players } = this.state;
    const seed = this.randomId();
    try {
      const deal = dealBoards(config, {
        seed,
        count: players.length,
        tolerance: this.settings.fairnessTolerance,
        previousWords: this.state.game?.words ?? [],
        seenClues: this.state.seenClues,
      });
      const first = deal.boards[0];
      if (first && 'entries' in first) this.state.seenClues = [...this.state.seenClues, ...first.entries.map((e) => clueKey(e.clue))].slice(-MAX_SEEN_CLUES);
      this.boards = {};
      players.forEach((p, i) => {
        const board = deal.boards[i];
        if (board) this.boards[p.id] = board;
        Object.assign(p, {
          status: 'active', found: [], placed: [], missed: [], solved: [], valid: 0, score: 0, lastFoundMs: 0, finishedMs: null,
          wantsRematch: false,
        } satisfies Partial<PlayerState>);
      });
      this.state.game = {
        id: this.randomId(),
        seed,
        words: deal.words,
        total: deal.total,
        startsAt: now + this.settings.countdownMs,
        stop: config.game === 'termine' ? newStopState(config, seed) : null,
        bingo: config.game === 'bingo' ? newBingoState(this.randomId()) : null,
        slides: config.game === 'quince' ? newSlides(config, seed, players) : null,
        domino: null,
        startedAt: null,
        endsAt: null,
        fairnessSpread: deal.spread,
        usedFallback: deal.usedFallback,
      };
    } catch (error) {
      if (error instanceof EngineError || error instanceof SudokuError || error instanceof CrosswordError) throw new RoomError('BOARD_GENERATION');
      throw error;
    }
    this.effects.push({ kind: 'boards-changed' });
    transition(this.state, 'COUNTDOWN');
    this.broadcastRoom();
    this.send('all', serverEvent('game:countdown', { startsAt: this.state.game.startsAt, serverNow: now }));
  }

  // ── Partida ─────────────────────────────────────────────────────────────────

  select(playerId: string, input: ClientPayload<'game:select'>, now: number): void {
    const player = this.require(playerId);
    const { selectionId } = input;
    const reject = (reason: SelectRejection): void =>
      this.send(playerId, serverEvent('game:select', { selectionId, accepted: false, reason }));
    const { game, status, config } = this.state;
    const board = this.boards[playerId];
    if (status !== 'PLAYING' || !game?.startedAt || !board || player.status !== 'active') return reject('NOT_PLAYING');
    if (isSudoku(board) || isCrossword(board) || isBingo(board) || config.game !== 'sopa-boba') return reject('NOT_PLAYING');

    const result = checkSelection(board, input.start, input.end, new Set(player.found.map((f) => f.letters)));
    if (!result.ok) return reject(result.reason);
    const { word, start, end, direction } = result.placement;
    if (!config.directions.includes(direction)) return reject('DIRECTION_NOT_ALLOWED');

    const elapsed = now - game.startedAt;
    const found = { letters: word.letters, start, end, points: wordPoints(word.letters.length) };
    player.found.push(found);
    player.score += found.points;
    player.lastFoundMs = elapsed;
    this.send(playerId, serverEvent('game:word-found', {
      selectionId, word: found, score: player.score, found: player.found.length,
    }));
    this.afterHit(player, game, elapsed, now);
  }

  /** Suquika: el servidor dice al momento si el número es correcto. Con vidas, al tercer error esa persona queda fuera. */
  place(playerId: string, { cell, digit }: ClientPayload<'game:place'>, now: number): void {
    const player = this.require(playerId);
    const { game, status, config } = this.state;
    const board = this.boards[playerId];
    const reply = (outcome: 'correct' | 'wrong' | 'ignored'): void =>
      this.send(playerId, serverEvent('game:placed', {
        cell, digit, outcome, score: player.score, mistakes: player.missed.length,
      }));
    if (status !== 'PLAYING' || !game?.startedAt || !board || !isSudoku(board) || player.status !== 'active') return reply('ignored');
    if (board.puzzle[cell] !== '0' || player.placed.some((p) => p.cell === cell)) return reply('ignored');
    const elapsed = now - game.startedAt;
    if (board.solution[cell] === String(digit)) {
      player.placed.push({ cell, digit });
      player.score += SUQUIKA_POINTS;
      player.lastFoundMs = elapsed;
      reply('correct');
      return this.afterHit(player, game, elapsed, now);
    }
    // Un reintento de red o insistir en lo mismo no gasta otra oportunidad.
    if (player.missed.some((m) => m.cell === cell && m.digit === digit)) return reply('ignored');
    player.missed.push({ cell, digit });
    if (config.game === 'suquika' && config.lives && player.missed.length >= MAX_MISTAKES) player.status = 'out';
    reply('wrong');
    if (player.status === 'out') {
      this.broadcastRoom();
      this.broadcastProgress();
      this.finishIfDone(now);
    }
  }

  /** Cruzao: se comprueba la palabra entera, y nunca se dice qué letra falla. */
  word(playerId: string, { entry, letters }: ClientPayload<'game:word'>, now: number): void {
    const player = this.require(playerId);
    const { game, status } = this.state;
    const board = this.boards[playerId];
    const reply = (outcome: 'correct' | 'wrong' | 'ignored'): void =>
      this.send(playerId, serverEvent('game:word-checked', { entry, letters, outcome, score: player.score }));
    if (status !== 'PLAYING' || !game?.startedAt || !board || !isCrossword(board) || player.status !== 'active') return reply('ignored');
    const target = board.entries[entry];
    if (!target || target.length !== letters.length || player.solved.includes(entry)) return reply('ignored');
    if (target.answer !== letters) return reply('wrong');
    const elapsed = now - game.startedAt;
    player.solved.push(entry);
    player.score += wordScore(target.length);
    player.lastFoundMs = elapsed;
    reply('correct');
    this.afterHit(player, game, elapsed, now);
  }

  /** Quince: varios toques por mensaje. Si no cuadran con el tablero del servidor, esa persona recibe el bueno. */
  moveTiles(playerId: string, input: ClientPayload<'quince:move'>, now: number): void {
    const player = this.require(playerId);
    const { game, status, config } = this.state;
    if (status !== 'PLAYING' || config.game !== 'quince' || !game?.startedAt || !game.slides || player.status !== 'active') return;
    if (!moveTiles(game.slides, config, playerId, input)) return this.sendGame(player, now);
    const placed = inPlace(game.slides[playerId]?.tiles ?? []);
    if (placed === player.valid) return;
    const elapsed = now - game.startedAt;
    if (placed > player.valid) player.lastFoundMs = elapsed;
    player.valid = placed;
    this.afterHit(player, game, elapsed, now);
  }

  /** Dominó: pone una ficha. Si no vale, esa persona recibe la mesa como está. */
  playTile(playerId: string, move: ClientPayload<'domino:play'>, now: number): void {
    this.require(playerId);
    this.dominoMatch()?.play(playerId, move, now, now - (this.state.game?.startedAt ?? now));
  }

  private dominoMatch(): DominoMatch | null {
    const { status, config, game, players } = this.state;
    if (status !== 'PLAYING' || config.game !== 'domino' || !game?.domino) return null;
    return new DominoMatch(config, game.domino, players, {
      paceMs: this.settings.dominoPaceOverrideMs,
      changed: (now) => this.broadcastGame(now),
      changedFor: (player, now) => this.sendGame(player, now),
      scored: () => this.broadcastProgress(),
      finish: (now) => this.finish('completed', now),
    });
  }

  /** Bingo: marca un número del cartón propio que ya haya salido. */
  markBall(playerId: string, cell: number, now: number): void {
    const player = this.require(playerId);
    const board = this.boards[playerId];
    const startedAt = this.state.game?.startedAt;
    if (!board || !isBingo(board) || !startedAt || player.status !== 'active') return;
    this.bingoMatch()?.mark(player, board, cell, now - startedAt, now);
  }

  claimBingo(playerId: string, now: number): void {
    const player = this.require(playerId);
    if (player.status === 'active') this.bingoMatch()?.claim(player, now);
  }

  private bingoMatch(): BingoMatch | null {
    const { status, config, game } = this.state;
    if (status !== 'PLAYING' || config.game !== 'bingo' || !game?.bingo) return null;
    return new BingoMatch(config, game.bingo, {
      ballMs: this.settings.bingoBallOverrideMs,
      changed: (now) => this.broadcastGame(now),
      changedFor: (player, now) => this.sendGame(player, now),
      progress: () => this.broadcastProgress(),
      won: (player, now) => {
        player.status = 'finished';
        player.finishedMs = now - (game.startedAt ?? now);
        this.broadcastProgress();
        // El primer bingo acaba la partida.
        this.finish('completed', now);
      },
      finish: (reason, now) => this.finish(reason, now),
    });
  }

  /** Termine: la ronda en curso, o error si no se está jugando. */
  stop(): StopMatch {
    const match = this.stopMatch();
    if (!match) throw new RoomError('INVALID_STATE');
    return match;
  }

  private stopMatch(): StopMatch | null {
    const { status, config, game, players } = this.state;
    if (status !== 'PLAYING' || config.game !== 'termine' || !game?.stop) return null;
    return new StopMatch(config, game.stop, players, {
      writingMs: this.settings.scoreDurationOverrideMs,
      changed: (now) => this.broadcastGame(now),
      scored: () => this.broadcastProgress(),
      finish: (now) => this.finish('completed', now),
    });
  }

  private broadcastGame(now: number): void {
    for (const player of this.state.players) this.sendGame(player, now);
  }

  private sendGame(player: PlayerState, now: number): void {
    const game = this.gameView(player);
    if (game) this.send(player.id, serverEvent('game:view', { game, serverNow: now }));
  }

  /** Tras cada acierto: ¿completó el tablero?, ¿acabó la partida? */
  private afterHit(player: PlayerState, game: GameState, elapsed: number, now: number): void {
    if (progressOf(player) === game.total) {
      player.status = 'finished';
      player.finishedMs = elapsed;
      const faster = this.state.players.filter((p) => p.finishedMs !== null && p.finishedMs < elapsed).length;
      this.send('all', serverEvent('game:player-finished', { playerId: player.id, elapsedMs: elapsed, position: faster + 1 }));
    }
    this.broadcastProgress();
    this.finishIfDone(now);
  }

  /** Dominó: el anfitrión pone, cambia o quita la música de toda la sala. */
  playMusic(byId: string, track: number | null, now: number): void {
    this.requireHost(byId);
    if (this.state.config.game !== 'domino') throw new RoomError('INVALID_STATE');
    this.state.music = track === null ? null : { track, startedAt: now + MUSIC_LEAD_MS };
    this.broadcastRoom();
  }

  react(playerId: string, emoji: Reaction): void {
    this.require(playerId);
    this.send('all', serverEvent('reaction', { playerId, emoji }));
  }

  /** Cualquiera puede pedir la revancha; se concreta cuando la acepta el anfitrión. */
  rematch(playerId: string, now: number): void {
    this.requireStatus('FINISHED');
    const player = this.require(playerId);
    player.wantsRematch = true;
    const accepted = playerId === this.state.hostId;
    this.send('all', serverEvent('room:rematch', { playerId, accepted }));
    if (accepted) {
      transition(this.state, 'WAITING');
      this.state.players = this.state.players.filter((p) => p.status !== 'abandoned');
      for (const p of this.state.players) {
        p.ready = p.wantsRematch;
        p.wantsRematch = false;
        p.status = 'active';
      }
      this.state.results = null;
      this.state.closesAt = null;
      this.boards = {};
      this.effects.push({ kind: 'boards-changed' });
      this.noteEmptiness(now);
      this.refreshReadiness();
    }
    this.broadcastRoom();
  }

  // ── Tiempo ──────────────────────────────────────────────────────────────────

  /** Aplica todo lo que ya venció. Se llama con cada alarma y antes de cada mensaje. */
  tick(now: number): void {
    const { state, settings } = this;
    const { game } = state;
    if (state.status === 'COUNTDOWN' && game && now >= game.startsAt) this.beginPlaying(game, now);
    // El límite de tiempo va antes que los abandonos: a igualdad de instante, la partida ya terminó.
    if (state.status === 'PLAYING' && game?.endsAt && now >= game.endsAt) this.finish('time', game.endsAt);
    this.stopMatch()?.tick(now);
    this.bingoMatch()?.tick(now);
    this.dominoMatch()?.tick(now, now - (game?.startedAt ?? now));

    for (const p of [...state.players]) {
      if (p.connected || p.disconnectedAt === null || p.status === 'abandoned') continue;
      if (now >= p.disconnectedAt + settings.reconnectGraceMs) this.dropPlayer(p.id, now);
    }

    if (state.closesAt !== null && now >= state.closesAt) this.destroy('expired');
    else if (
      (state.status === 'WAITING' || state.status === 'READY') &&
      state.emptySince !== null &&
      now >= state.emptySince + settings.lobbyIdleMs
    ) {
      this.destroy('empty');
    }
  }

  nextDeadline(): number | null {
    const { state, settings } = this;
    const times: number[] = [];
    if (state.status === 'CANCELLED') return null;
    if (state.status === 'COUNTDOWN' && state.game) times.push(state.game.startsAt);
    if (state.status === 'PLAYING' && state.game?.endsAt) times.push(state.game.endsAt);
    const stop = this.stopMatch();
    if (stop) times.push(stop.deadline);
    const bingo = this.bingoMatch();
    if (bingo) times.push(bingo.deadline);
    const domino = this.dominoMatch();
    if (domino) times.push(domino.deadline);
    for (const p of state.players) {
      if (!p.connected && p.disconnectedAt !== null && p.status !== 'abandoned') {
        times.push(p.disconnectedAt + settings.reconnectGraceMs);
      }
    }
    if (state.closesAt !== null) times.push(state.closesAt);
    if ((state.status === 'WAITING' || state.status === 'READY') && state.emptySince !== null) {
      times.push(state.emptySince + settings.lobbyIdleMs);
    }
    return times.length > 0 ? Math.min(...times) : null;
  }

  // ── Vistas ──────────────────────────────────────────────────────────────────

  view(): RoomView {
    const { code, name, status, hostId, config, results, closesAt, music } = this.state;
    return { code, name, status, hostId, config, results, closesAt, music, players: this.state.players.map(playerView) };
  }

  preview(playerId: string | null): RoomPreview {
    const { code, name, status, config, players, hostId } = this.state;
    return {
      code,
      name,
      status,
      config,
      hostName: players.find((p) => p.id === hostId)?.nickname ?? null,
      players: players.length,
      maxPlayers: config.maxPlayers,
      avatars: players.map((p) => p.avatar),
      blocked: this.blockedReason(playerId),
    };
  }

  // ── Internos ────────────────────────────────────────────────────────────────

  private beginPlaying(game: GameState, now: number): void {
    const { config } = this.state;
    const duration =
      config.game === 'termine' ? StopMatch.maxDuration(config)
      : config.game === 'bingo' ? BingoMatch.maxDuration(config)
      : config.game === 'domino' ? DominoMatch.MAX_DURATION_MS
      : config.mode === 'race'
        ? this.settings.raceLimitMs * raceFactor(config)
        : (this.settings.scoreDurationOverrideMs ?? config.durationSec * 1000);
    // El inicio oficial es el instante real del cambio de estado, idéntico para todos.
    game.startedAt = now;
    game.endsAt = now + duration;
    transition(this.state, 'PLAYING');
    this.stopMatch()?.begin(now);
    this.bingoMatch()?.begin(this.state.players, now);
    // Las sillas se asignan ahora: durante la cuenta atrás alguien pudo irse.
    if (config.game === 'domino') game.domino = newDominoState(config, this.state.players, this.randomId());
    this.dominoMatch()?.begin(now);
    this.broadcastRoom();
    for (const player of this.state.players) {
      const view = this.gameView(player);
      if (view) this.send(player.id, serverEvent('game:start', { game: view, serverNow: now }));
    }
  }

  private gameView(player: PlayerState): PlayerGameView | null {
    const { game, status, config } = this.state;
    const board = this.boards[player.id];
    if (!game?.startedAt || !game.endsAt) return null;
    if (status !== 'PLAYING' && status !== 'FINISHED') return null;
    const common = {
      gameId: game.id,
      mode: config.mode,
      startedAt: game.startedAt,
      endsAt: game.endsAt,
      score: player.score,
      finishedElapsedMs: player.finishedMs,
    };
    if (config.game === 'termine') return game.stop && { ...common, ...new StopMatch(config, game.stop, this.state.players).view(player.id) };
    if (config.game === 'domino') return game.domino && { ...common, ...new DominoMatch(config, game.domino, this.state.players).view(player.id) };
    if (config.game === 'quince') {
      const run = game.slides?.[player.id];
      return run ? { ...common, game: 'quince', size: config.size, tiles: run.tiles, taps: run.taps, moves: run.moves } : null;
    }
    if (!board) return null;
    if (isBingo(board)) return config.game === 'bingo' && game.bingo ? { ...common, ...new BingoMatch(config, game.bingo).view(player.id, board) } : null;
    if (isCrossword(board)) {
      const solved = player.solved.map((entry) => ({ entry, answer: board.entries[entry]?.answer ?? '' }));
      return { ...common, game: 'cruzao', puzzle: publicView(board), solved };
    }
    return isSudoku(board)
      ? { ...common, game: 'suquika', puzzle: board.puzzle, placed: player.placed, missed: player.missed }
      : { ...common, game: 'sopa-boba', size: board.size, rows: board.rows, words: game.words, found: player.found };
  }

  private dropPlayer(playerId: string, now: number): void {
    const { state } = this;
    const player = this.find(playerId);
    if (!player) return;
    if (state.status === 'PLAYING') {
      // Conserva su fila para la clasificación, pero ya no compite.
      if (player.status === 'active') player.status = 'abandoned';
      player.connected = false;
      player.disconnectedAt = null;
    } else {
      state.players = state.players.filter((p) => p.id !== playerId);
    }
    if (state.hostId === playerId) this.transferHost();
    this.noteEmptiness(now);
    if (state.status === 'COUNTDOWN' && state.players.length < MIN_PLAYERS) {
      transition(state, 'WAITING');
      this.boards = {};
      this.effects.push({ kind: 'boards-changed' });
    }
    this.refreshReadiness();
    this.broadcastRoom();
    if (state.status === 'PLAYING') {
      this.broadcastProgress();
      this.finishIfDone(now);
      this.stopMatch()?.presenceChanged(now);
      this.dominoMatch()?.seatChanged(now);
    }
  }

  private transferHost(): void {
    const others = this.state.players.filter((p) => p.id !== this.state.hostId && p.status !== 'abandoned');
    this.state.hostId = (others.find((p) => p.connected) ?? others[0])?.id ?? null;
  }

  private noteEmptiness(now: number): void {
    if (this.state.players.some((p) => p.connected)) this.state.emptySince = null;
    else this.state.emptySince ??= now;
  }

  /**
   * Acaba cuando nadie sigue jugando o cuando solo falta una persona y alguien ya completó su tablero.
   * En Dominó, mientras quede alguien: la máquina ocupa las sillas de quienes se van.
   * En carrera también si los demás agotaron sus errores: quien queda ya ganó.
   */
  private finishIfDone(now: number): void {
    const count = (status: PlayerState['status']): number => this.state.players.filter((p) => p.status === status).length;
    const [active, finished, out] = [count('active'), count('finished'), count('out')];
    // Termine y Bingo se juegan contra alguien: con una sola persona no hay partida posible.
    const isDecided = finished > 0 || this.state.config.game === 'termine' || this.state.config.game === 'bingo' || (out > 0 && this.state.config.mode === 'race');
    if (active > (isDecided ? 1 : 0)) return;
    this.finish(active + finished + out > 0 ? 'completed' : 'abandoned', now);
  }

  private finish(reason: FinishReason, at: number): void {
    const { state } = this;
    const { game, config } = state;
    if (!game?.startedAt) return;
    transition(state, 'FINISHED');
    const ranked = rankPlayers(state.players, config.mode, game.total, at - game.startedAt);
    const rows = game.domino && game.domino.match.winner !== null ? rankTable(ranked, game.domino.match.points) : ranked;
    state.results = { gameId: game.id, mode: config.mode, reason, rows, finishedAt: at };
    state.closesAt = at + this.settings.finishedTtlMs;
    this.effects.push({ kind: 'save-results' });
    this.send('all', serverEvent('game:finish', { reason }));
    this.send('all', serverEvent('game:results', { results: state.results }));
    // La clasificación ya está fijada: quien abandonó deja libre su sitio.
    state.players = state.players.filter((p) => p.status !== 'abandoned');
    this.broadcastRoom();
  }

  private destroy(reason: 'expired' | 'empty'): void {
    transition(this.state, 'CANCELLED');
    this.send('all', serverEvent('room:closed', { reason }));
    this.effects.push({ kind: 'destroy', reason });
  }

  private refreshReadiness(): void {
    const { state } = this;
    if (state.status !== 'WAITING' && state.status !== 'READY') return;
    const ready =
      state.players.length >= MIN_PLAYERS &&
      state.players.every((p) => p.connected && (p.ready || p.id === state.hostId));
    const next = ready ? 'READY' : 'WAITING';
    if (state.status !== next) transition(state, next);
  }

  private broadcastRoom(): void {
    this.send('all', serverEvent('room:update', { room: this.view() }));
  }

  private broadcastProgress(): void {
    const players: ProgressRow[] = this.state.players.map((p) => ({
      id: p.id, found: progressOf(p), score: p.score, status: p.status,
    }));
    this.send('all', serverEvent('game:progress', { players }));
  }

  private send(to: string | 'all', event: ServerEvent): void {
    this.effects.push({ kind: 'send', to, event });
  }

  private find(id: string | null): PlayerState | undefined {
    return this.state.players.find((p) => p.id === id);
  }

  private require(id: string): PlayerState {
    const player = this.find(id);
    if (!player) throw new RoomError('INVALID_STATE');
    return player;
  }

  private requireHost(id: string): void {
    if (this.state.hostId !== id) throw new RoomError('NOT_HOST');
  }

  private requireStatus(...allowed: RoomState['status'][]): void {
    if (!allowed.includes(this.state.status)) throw new RoomError('INVALID_STATE');
  }
}

function playerView(p: PlayerState): PlayerView {
  return {
    id: p.id,
    nickname: p.nickname,
    avatar: p.avatar,
    ready: p.ready,
    connected: p.connected,
    status: p.status,
    found: progressOf(p),
    score: p.score,
    wantsRematch: p.wantsRematch,
  };
}

