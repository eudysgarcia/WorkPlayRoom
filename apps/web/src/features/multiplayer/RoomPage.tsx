import { ERROR_MESSAGES, roomCodeSchema } from '@sopa/shared';
import type { RoomPreview } from '@sopa/shared';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { Button, Card, LinkButton, Loading, Message } from '../../components/ui';
import { api, ApiError } from '../../services/api';
import { isMultiplayerConfigured } from '../../services/config';
import type { EndReason } from '../../services/room-client';
import { useProfile } from '../../stores/profile';
import { connectRoom, disconnectRoom, useRoom } from '../../stores/room';
import { BingoRoomGame } from '../bingo/BingoRoomGame';
import { CruzaoRoomGame } from '../cruzao/CruzaoRoomGame';
import { DominoRoomGame } from '../domino/DominoRoomGame';
import { RoomGame } from '../gameplay/RoomGame';
import { configLine } from '../games';
import { ProfileForm } from '../guest/ProfileForm';
import { Lobby } from '../lobby/Lobby';
import { QuinceRoomGame } from '../quince/QuinceRoomGame';
import { RoomResults } from '../results/RoomResults';
import { SuquikaRoomGame } from '../suquika/SuquikaRoomGame';
import { TermineRoomGame } from '../termine/TermineRoomGame';
import { ConnectionBanner } from './ConnectionBanner';
import { Countdown } from './Countdown';
import { NotConfigured } from './NotConfigured';

export function RoomPage() {
  const code = roomCodeSchema.safeParse(useParams()['code'] ?? '');
  if (!isMultiplayerConfigured) return <NotConfigured />;
  if (!code.success) return <Ended reason="ROOM_NOT_FOUND" />;
  return <RoomEntry key={code.data} code={code.data} />;
}

/** Con perfil confirmado se entra directo; si no, el enlace muestra primero la invitación. */
function RoomEntry({ code }: { code: string }) {
  const confirmed = useProfile((s) => s.confirmed);
  const [accepted, setAccepted] = useState(confirmed);
  return accepted ? <LiveRoom code={code} /> : <Invitation code={code} onAccept={() => setAccepted(true)} />;
}

function Invitation({ code, onAccept }: { code: string; onAccept: () => void }) {
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const load = useCallback(async () => {
    try {
      setPreview(await api.previewRoom(code));
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError('INTERNAL'));
    }
  }, [code]);
  useEffect(() => {
    // La consulta es asíncrona: el estado cambia al llegar la respuesta, no durante el efecto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (error?.code === 'NETWORK') return <Ended reason="failed" onRetry={() => { setError(null); void load(); }} />;
  if (error) return <Ended reason={error.code} />;
  if (!preview) return <Loading label="Buscando la sala…" />;
  if (preview.blocked) return <Ended reason={preview.blocked} />;
  const { config } = preview;
  return (
    <div className="mx-auto grid max-w-xl gap-5 pt-8">
      <div>
        <p className="mb-2 text-lg text-muted">{preview.hostName ? `${preview.hostName} te invita a jugar` : 'Te invitaron a jugar'}</p>
        <h1 className="text-4xl sm:text-5xl">{preview.name}</h1>
        <p className="mt-3 text-lg">{configLine(config)}</p>
        {preview.avatars.length > 0 && (
          <div className="mt-4 flex items-center -space-x-2" aria-label={`${preview.players} de ${preview.maxPlayers} jugadores dentro`} role="img">
            {preview.avatars.map((a, i) => <Avatar key={i} index={a} size={44} className="rounded-full ring-4 ring-bg" />)}
          </div>
        )}
      </div>
      <Card><ProfileForm submitLabel="Entrar a la sala" onSaved={onAccept} /></Card>
    </div>
  );
}

function LiveRoom({ code }: { code: string }) {
  useEffect(() => {
    void connectRoom(code);
    return disconnectRoom;
  }, [code]);
  const { room, ended, game, connection, startsAt, clockOffset } = useRoom();

  if (ended) return <Ended reason={ended} onRetry={() => void connectRoom(code)} />;
  if (!room) return <Loading label="Entrando a la sala…" />;
  return (
    <>
      <ConnectionBanner status={connection} />
      {room.status === 'COUNTDOWN' && <Countdown startsAt={startsAt} clockOffset={clockOffset} />}
      {(room.status === 'WAITING' || room.status === 'READY' || room.status === 'COUNTDOWN') && <Lobby room={room} />}
      {room.status === 'PLAYING' && (
        game?.game === 'suquika' ? <SuquikaRoomGame key={game.gameId} room={room} game={game} />
        : game?.game === 'cruzao' ? <CruzaoRoomGame key={game.gameId} room={room} game={game} />
        : game?.game === 'termine' ? <TermineRoomGame key={game.gameId} room={room} game={game} />
        : game?.game === 'bingo' ? <BingoRoomGame key={game.gameId} room={room} game={game} />
        : game?.game === 'quince' ? <QuinceRoomGame key={game.gameId} room={room} game={game} />
        : game?.game === 'domino' ? <DominoRoomGame key={game.gameId} game={game} />
        : game ? <RoomGame room={room} game={game} />
        : <Loading label="Repartiendo tableros…" />
      )}
      {room.status === 'FINISHED' && room.results && <RoomResults room={room} results={room.results} />}
    </>
  );
}

const ENDINGS: Readonly<Partial<Record<EndReason, { title: string; text: string }>>> = {
  replaced: { title: 'Seguiste en otra pestaña', text: 'Esta sala está abierta en otra ventana con tu mismo perfil.' },
  closed: { title: 'La sala se cerró', text: 'Pasó un buen rato sin actividad. Puedes crear otra cuando quieras.' },
  failed: { title: 'Sin conexión', text: 'No pudimos llegar al servidor. Revisa tu conexión e inténtalo otra vez.' },
  ROOM_NOT_FOUND: { title: 'Esa sala no existe', text: ERROR_MESSAGES.ROOM_NOT_FOUND },
  ROOM_FULL: { title: 'No queda sitio', text: ERROR_MESSAGES.ROOM_FULL },
  GAME_IN_PROGRESS: { title: 'Ya están jugando', text: ERROR_MESSAGES.GAME_IN_PROGRESS },
  KICKED: { title: 'No puedes entrar', text: ERROR_MESSAGES.KICKED },
};
const RETRYABLE: readonly EndReason[] = ['replaced', 'failed', 'GAME_IN_PROGRESS', 'ROOM_FULL', 'RATE_LIMITED', 'INTERNAL'];

function Ended({ reason, onRetry }: { reason: EndReason; onRetry?: () => void }) {
  const navigate = useNavigate();
  const game = useRoom((s) => s.room?.config.game);
  useEffect(() => {
    if (reason === 'left') void navigate(`/${game ?? ''}`, { replace: true });
  }, [reason, navigate, game]);
  if (reason === 'left') return null;
  const { title, text } = ENDINGS[reason] ?? {
    title: 'No se pudo entrar',
    text: reason in ERROR_MESSAGES ? ERROR_MESSAGES[reason as keyof typeof ERROR_MESSAGES] : ERROR_MESSAGES.INTERNAL,
  };
  return (
    <Message
      title={title}
      action={
        <div className="flex flex-wrap justify-center gap-4">
          {RETRYABLE.includes(reason) && <Button onClick={onRetry ?? (() => location.reload())}>{reason === 'replaced' ? 'Jugar aquí' : 'Reintentar'}</Button>}
          <LinkButton to="/" tone="plain">Volver al inicio</LinkButton>
        </div>
      }
    >
      {text}
    </Message>
  );
}
