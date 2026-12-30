import type { RoomMusic } from '@sopa/shared';
import { useEffect, useRef, useState } from 'react';
import { loadYouTube, PLAYER_STATE } from '../../services/youtube';
import type { YouTubePlayer } from '../../services/youtube';
import { BACHATAS, positionAt } from './bachatas';

/**
 * Segundos de desfase que se corrigen. Se empieza exigente, por si dos personas se oyen de cerca, pero cada salto corta
 * el audio un instante: tras unos intentos por canción solo se corrige lo que se nota de verdad.
 */
const DRIFT = { fine: 0.2, coarse: 0.8 };
const FINE_TRIES = 3;
const CORRECT_EVERY_MS = 5000;
/** Si en este tiempo no ha arrancado, el navegador está esperando a que la persona toque. */
const BLOCKED_AFTER_MS = 5000;
/** Lo que se deja asentar una canción recién cargada antes de la primera corrección. */
const SETTLE_MS = 1000;

/**
 * La misma canción, por el mismo segundo, en todos los equipos de la sala. No se reparte audio: cada equipo la pide
 * a YouTube y se coloca según la hora del servidor. Si se atrasa (un anuncio, la red, una pausa), se pone al día.
 */
export function RoomPlayer({ music, clockOffset }: { music: RoomMusic; clockOffset: number }) {
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef({ music, clockOffset });
  const [notice, setNotice] = useState<'blocked' | 'failed' | null>(null);
  useEffect(() => { latest.current = { music, clockOffset }; }, [music, clockOffset]);

  useEffect(() => {
    const target = (): { index: number; second: number } => positionAt(latest.current.music, Date.now() + latest.current.clockOffset);
    let [player, timer, disposed]: [YouTubePlayer | null, number | undefined, boolean] = [null, undefined, false];
    let [index, started, loadedAt, correctedAt] = [-1, false, 0, 0];
    /** Lo que tarda este equipo en seguir tras un salto: se aprende del salto anterior, no de la carga inicial. */
    let [lead, jumped, tries] = [0, false, 0];

    const follow = (): void => {
      if (!player) return;
      const now = Date.now();
      const { index: wanted, second } = target();
      if (wanted !== index) {
        [index, loadedAt, correctedAt, started, tries] = [wanted, now, now, false, 0];
        player.loadVideoById({ videoId: BACHATAS[wanted]?.id ?? '', startSeconds: second });
        setNotice(null);
        return;
      }
      const state = player.getPlayerState();
      if (state === PLAYER_STATE.playing) {
        if (!started) [started, correctedAt, jumped] = [true, now - CORRECT_EVERY_MS + SETTLE_MS, false];
        setNotice(null);
        const late = second - player.getCurrentTime();
        if (Math.abs(late) < (tries < FINE_TRIES ? DRIFT.fine : DRIFT.coarse) || now - correctedAt < CORRECT_EVERY_MS) return;
        if (jumped && Math.abs(late) < 4) lead = Math.min(3, Math.max(0, lead + late));
        [correctedAt, jumped, tries] = [now, true, tries + 1];
        player.seekTo(second + lead, true);
      } else if (!started && state !== PLAYER_STATE.buffering && now - loadedAt > BLOCKED_AFTER_MS) {
        setNotice((n) => n ?? 'blocked');
      }
    };

    void loadYouTube().then((api) => {
      if (disposed || !box.current) return;
      const slot = document.createElement('div');
      box.current.replaceChildren(slot);
      const first = target();
      [index, loadedAt, correctedAt] = [first.index, Date.now(), Date.now()];
      const created = new api.Player(slot, {
        host: 'https://www.youtube-nocookie.com', width: '100%', height: '200', videoId: BACHATAS[first.index]?.id ?? '',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, hl: 'es', start: Math.floor(first.second), origin: location.origin },
        events: {
          onReady: () => {
            if (disposed) return;
            player = created;
            created.playVideo();
            timer = window.setInterval(follow, 500);
          },
          onError: () => setNotice('failed'),
        },
      });
      cleanup = () => created.destroy();
    }).catch(() => { if (!disposed) setNotice('failed'); });
    let cleanup = (): void => undefined;
    return () => {
      disposed = true;
      window.clearInterval(timer);
      cleanup();
    };
  }, []);

  return (
    <>
      <div ref={box} data-testid="room-player" className="h-50 w-full bg-black [&_iframe]:block" />
      {notice && <p role="status" className="p-2 text-center text-sm">{notice === 'blocked' ? 'Toca el video para oírla.' : 'Esta canción no carga aquí. La siguiente entra sola.'}</p>}
    </>
  );
}
