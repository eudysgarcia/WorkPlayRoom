import { CLOSE_CODES, PROTOCOL_VERSION, WS_AUTH_PREFIX, WS_SUBPROTOCOL } from '@sopa/shared';
import type { ClientEventType, ClientPayload, ErrorCode, ServerEvent } from '@sopa/shared';
import { config } from './config';

export type ConnectionStatus = 'connecting' | 'online' | 'reconnecting';
export type EndReason = 'replaced' | 'left' | 'closed' | 'failed' | ErrorCode;

export interface RoomClientHandlers {
  onStatus: (status: ConnectionStatus) => void;
  onEvent: (event: ServerEvent) => void;
  onEnd: (reason: EndReason) => void;
  /** Revisa por HTTP si la sala sigue ahí. `null` = seguir reintentando. */
  probe: () => Promise<ErrorCode | null>;
}

const PING_MS = 20_000;
const PONG_TIMEOUT_MS = 8_000;
const RETRY_MS = [400, 800, 1500, 3000, 5000] as const;

/**
 * Conexión con una sala: latidos, reconexión con espera creciente y cierre definitivo cuando el
 * servidor lo indica. No interpreta el juego; eso es cosa del store.
 */
export class RoomClient {
  private ws: WebSocket | null = null;
  private attempts = 0;
  private everJoined = false;
  private ended = false;
  private lastError: ErrorCode | null = null;
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  private pongTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly code: string,
    private readonly token: string,
    private readonly handlers: RoomClientHandlers,
  ) {
    addEventListener('online', this.retryNow);
    document.addEventListener('visibilitychange', this.onVisible);
    this.open();
  }

  send<T extends ClientEventType>(type: T, payload: ClientPayload<T>): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ v: PROTOCOL_VERSION, type, payload }));
    return true;
  }

  /** Corta sin abandonar: el asiento queda reservado un minuto. */
  dispose(): void {
    if (this.ended) return;
    this.ended = true;
    this.cleanup();
    this.ws?.close(1000);
  }

  private open(): void {
    this.handlers.onStatus(this.everJoined ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(`${config.wsUrl}/api/rooms/${this.code}/ws`, [WS_SUBPROTOCOL, WS_AUTH_PREFIX + this.token]);
    this.ws = ws;
    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.send(this.everJoined ? 'session:resume' : 'room:join', {});
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(this.ping, PING_MS);
    });
    ws.addEventListener('message', (message) => {
      if (this.ws === ws) this.receive(String(message.data));
    });
    ws.addEventListener('close', (event) => {
      if (this.ws === ws) this.onClose(event.code);
    });
  }

  private receive(text: string): void {
    clearTimeout(this.pongTimer);
    if (text === 'pong') return;
    const event = JSON.parse(text) as ServerEvent;
    if (event.type === 'session:resume') {
      this.everJoined = true;
      this.attempts = 0;
      this.handlers.onStatus('online');
    }
    if (event.type === 'error') this.lastError = event.payload.code;
    this.handlers.onEvent(event);
  }

  private readonly ping = (): void => {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send('ping');
    clearTimeout(this.pongTimer);
    this.pongTimer = setTimeout(() => this.drop(), PONG_TIMEOUT_MS);
  };

  /** Abandona un socket que ya no responde sin esperar a que el sistema lo note. */
  private drop(): void {
    const old = this.ws;
    this.ws = null;
    old?.close();
    this.onClose(1006);
  }

  private onClose(code: number): void {
    clearInterval(this.pingTimer);
    clearTimeout(this.pongTimer);
    if (this.ended) return;
    if (code === CLOSE_CODES.replaced) return this.end('replaced');
    if (code === CLOSE_CODES.left) return this.end('left');
    if (code === CLOSE_CODES.closed) return this.end('closed');
    if (code === CLOSE_CODES.rejected) return this.end(this.lastError ?? 'KICKED');
    if (code === CLOSE_CODES.abuse) return this.end('RATE_LIMITED');
    this.handlers.onStatus(this.everJoined ? 'reconnecting' : 'connecting');
    const delay = RETRY_MS[Math.min(this.attempts, RETRY_MS.length - 1)] ?? 5000;
    this.attempts++;
    if (!this.everJoined && this.attempts > 5) return this.end('failed');
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.reconnect(), delay * (0.8 + Math.random() * 0.4));
  }

  private async reconnect(): Promise<void> {
    // Un rechazo HTTP llega al navegador como un corte cualquiera: se pregunta el motivo.
    const gone = this.attempts >= 2 ? await this.handlers.probe() : null;
    if (this.ended) return;
    if (gone) this.end(gone);
    else this.open();
  }

  private readonly retryNow = (): void => {
    if (this.ended || this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) return;
    clearTimeout(this.retryTimer);
    this.open();
  };

  private readonly onVisible = (): void => {
    if (document.visibilityState !== 'visible') return;
    if (this.ws?.readyState === WebSocket.OPEN) this.ping();
    else this.retryNow();
  };

  private end(reason: EndReason): void {
    this.ended = true;
    this.cleanup();
    this.handlers.onEnd(reason);
  }

  private cleanup(): void {
    clearInterval(this.pingTimer);
    clearTimeout(this.pongTimer);
    clearTimeout(this.retryTimer);
    removeEventListener('online', this.retryNow);
    document.removeEventListener('visibilitychange', this.onVisible);
  }
}
