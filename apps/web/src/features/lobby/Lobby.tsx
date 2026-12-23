import { MIN_PLAYERS } from '@sopa/shared';
import type { PlayerView, RoomConfig, RoomView } from '@sopa/shared';
import { Check, Copy, Crown, LogOut, Pencil, Share2, UserMinus } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { difficultyLabel, themeLabel } from '../../components/PuzzleFields';
import { Button, Card, IconButton, Modal } from '../../components/ui';
import { copyText, inviteLink, shareText } from '../../services/share';
import { sendRoom, useRoom } from '../../stores/room';
import { toast } from '../../stores/toasts';
import { RoomConfigFields } from '../multiplayer/RoomConfigFields';

export function Lobby({ room }: { room: RoomView }) {
  const you = useRoom((s) => s.you);
  const [draft, setDraft] = useState<RoomConfig | null>(null);
  const [kicking, setKicking] = useState<PlayerView | null>(null);
  const isHost = room.hostId === you;
  const me = room.players.find((p) => p.id === you);
  const { config, players } = room;
  const waitingFor = players.filter((p) => p.id !== room.hostId && (!p.ready || !p.connected));
  const host = players.find((p) => p.id === room.hostId);

  const status =
    players.length < MIN_PLAYERS ? 'Comparte el código: hace falta al menos otra persona.'
    : waitingFor.length > 0 ? `Falta que ${waitingFor.map((p) => p.nickname).join(', ')} ${waitingFor.length === 1 ? 'esté listo' : 'estén listos'}.`
    : isHost ? 'Todo listo. Empieza cuando quieras.' : `Todo listo. ${host?.nickname ?? 'El anfitrión'} da la salida.`;

  const invite = async (): Promise<void> => {
    const result = await shareText(`Juega conmigo a Sopa Boba. Sala ${room.code}:`, inviteLink(room.code));
    if (result === 'copied') toast('Invitación copiada', 'good');
    if (result === 'failed') toast('No se pudo copiar. Dicta el código de la sala.', 'bad');
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-5 pt-4">
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 pt-1 text-3xl break-words sm:text-5xl">{room.name}</h1>
        <Button tone="plain" size="sm" onClick={() => sendRoom('room:leave', {})}><LogOut className="size-4" aria-hidden /> Salir</Button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <h2 className="mb-4 text-2xl">Jugadores <span className="text-muted">{players.length}/{config.maxPlayers}</span></h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {players.map((p) => {
              const ready = p.ready || p.id === room.hostId;
              return (
                <li key={p.id} className="flex min-h-18 items-center gap-3 rounded-2xl bg-sunken p-2 pr-3">
                  <Avatar index={p.avatar} size={52} dimmed={!p.connected} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 font-medium">
                      <span className="truncate">{p.nickname}</span>
                      {p.id === room.hostId && <Crown className="size-4 shrink-0 text-taro-text" aria-label="Anfitrión" />}
                    </p>
                    <p className={`text-sm ${!p.connected ? 'text-coral-text' : ready ? 'text-matcha-text' : 'text-muted'}`}>
                      {!p.connected ? 'Desconectado' : p.id === room.hostId ? 'Anfitrión' : ready ? 'Listo' : 'Preparándose'}{p.id === you && ' · tú'}
                    </p>
                  </div>
                  {isHost && p.id !== you && <IconButton label={`Sacar a ${p.nickname}`} onClick={() => setKicking(p)}><UserMinus className="size-5" /></IconButton>}
                </li>
              );
            })}
            {Array.from({ length: Math.max(0, Math.min(MIN_PLAYERS, config.maxPlayers) - players.length) }, (_, i) => (
              <li key={i} className="grid min-h-18 place-items-center rounded-2xl border-2 border-dashed border-line text-muted">Esperando…</li>
            ))}
          </ul>
          <p className="mt-5 text-lg text-pretty" role="status">{status}</p>
          <div className="mt-4">
            {isHost
              ? <Button size="lg" className="w-full sm:w-auto" disabled={room.status !== 'READY'} onClick={() => sendRoom('game:start', {})}>Empezar partida</Button>
              : <Button size="lg" tone={me?.ready ? 'quiet' : 'matcha'} className="w-full sm:w-auto" onClick={() => sendRoom(me?.ready ? 'player:unready' : 'player:ready', {})}>
                  {me?.ready ? 'Ya no estoy listo' : <><Check className="size-6" strokeWidth={3} aria-hidden /> Estoy listo</>}
                </Button>}
          </div>
        </Card>

        <div className="grid gap-5">
          <section className="rounded-card bg-mango p-5 text-night sm:p-6">
            <h2 className="text-xl">Código de la sala</h2>
            <button type="button" title="Copiar código" data-testid="room-code" className="my-3 block font-display text-5xl font-extrabold leading-none tracking-[0.12em]" onClick={() => void copyText(room.code).then((ok) => toast(ok ? 'Código copiado' : 'No se pudo copiar', ok ? 'good' : 'bad'))}>{room.code}</button>
            <Button onClick={() => void invite()}>
              {matchMedia('(pointer: coarse)').matches ? <Share2 className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />} Invitar con enlace
            </Button>
          </section>
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-2xl">Partida</h2>
              {isHost && <IconButton label="Cambiar la partida" quiet onClick={() => setDraft(config)}><Pencil className="size-5" /></IconButton>}
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
              {[
                ['Modalidad', config.mode === 'race' ? 'Carrera' : `Puntuación, ${config.durationSec / 60} min`],
                ['Dificultad', difficultyLabel(config.difficulty)],
                ['Tema', themeLabel(config.theme)],
                ['Tablero', `${config.size}×${config.size}, ${config.wordCount} palabras`],
              ].map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}
            </dl>
          </Card>
        </div>
      </div>

      <Modal open={draft !== null && isHost} title="Cambiar la partida" onClose={() => setDraft(null)}>
        {draft && (
          <div className="grid gap-6">
            <RoomConfigFields value={draft} onChange={setDraft} minPlayers={players.length} />
            <Button onClick={() => { sendRoom('room:update', { config: draft }); setDraft(null); }}>Guardar cambios</Button>
          </div>
        )}
      </Modal>
      <Modal open={kicking !== null} title={`¿Sacar a ${kicking?.nickname ?? ''}?`} onClose={() => setKicking(null)}>
        <p className="mb-6 text-muted">No podrá volver a entrar a esta sala.</p>
        <div className="flex flex-wrap gap-3">
          <Button tone="coral" onClick={() => { if (kicking) sendRoom('room:kick', { playerId: kicking.id }); setKicking(null); }}>Sacar</Button>
          <Button tone="quiet" onClick={() => setKicking(null)}>Cancelar</Button>
        </div>
      </Modal>
    </div>
  );
}
