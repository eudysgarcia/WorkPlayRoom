import type { RoomMusic } from '@sopa/shared';
import { FolderOpen, GripHorizontal, ListMusic, Music, Shuffle, Volume2, VolumeX, X } from 'lucide-react';
import { motion, useDragControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Button, Modal } from '../../components/ui';
import { useSettings } from '../../stores/settings';
import { BACHATAS, playerUrl } from './bachatas';
import { RoomPlayer } from './RoomPlayer';

type Playing = { kind: 'youtube'; start: number } | { kind: 'files'; files: readonly File[] };

/** Canciones elegidas del equipo. Se leen en el navegador: no se suben a ningún sitio. */
function OwnSongs({ files }: { files: readonly File[] }) {
  const [index, setIndex] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  const file = files[index];
  useEffect(() => {
    if (!file || !audio.current) return;
    const url = URL.createObjectURL(file);
    audio.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const step = (by: number): void => {
    setFailed(false);
    setIndex((index + by + files.length) % files.length);
  };
  return (
    <div className="grid gap-2 p-3">
      <p className="truncate text-sm font-medium" data-testid="song">{file?.name.replace(/\.\w+$/, '')}</p>
      {failed && <p role="alert" className="text-sm">Este navegador no puede con ese archivo.</p>}
      <audio ref={audio} controls autoPlay loop={files.length === 1} className="w-full" onEnded={() => step(1)} onError={() => setFailed(true)} />
      {files.length > 1 && <div className="flex gap-2"><Button size="sm" onClick={() => step(-1)}>Anterior</Button><Button size="sm" onClick={() => step(1)}>Siguiente</Button></div>}
    </div>
  );
}

const BAR = 'grid size-9 place-items-center rounded-full hover:bg-white/15';

/** En sala: la música que pone el anfitrión y suena para todos. */
export interface SharedMusic {
  playing: RoomMusic | null;
  isHost: boolean;
  host: string;
  /** Hora del servidor menos hora local. */
  clockOffset: number;
  onChange: (track: number | null) => void;
}

/**
 * La música de la mesa. En sala la elige el anfitrión y suena igual para todos; quien no la quiera, la silencia en su
 * equipo y deja de pedirla. Las canciones propias suenan solo aquí, y mientras tanto callan la de la sala.
 * El video queda siempre a la vista, como piden las condiciones de YouTube: se puede mover, pero no esconder y seguir oyéndolo.
 */
export function Radio({ className, shared }: { className: string; shared?: SharedMusic | undefined }) {
  const [open, setOpen] = useState(false);
  const [own, setOwn] = useState<Playing | null>(null);
  const { roomMusic, setRoomMusic } = useSettings();
  const drag = useDragControls();
  const inRoom = shared?.playing ?? null;
  const following = own === null && inRoom !== null && roomMusic;
  const isMuted = inRoom !== null && !following;
  const canChoose = !shared || shared.isHost;

  const start = (track: number): void => {
    setOpen(false);
    if (!shared) return setOwn({ kind: 'youtube', start: track });
    setOwn(null);
    setRoomMusic(true);
    shared.onChange(track);
  };
  const listenRoom = (): void => {
    setOwn(null);
    setRoomMusic(true);
    setOpen(false);
  };
  const pickFiles = (event: ChangeEvent<HTMLInputElement>): void => {
    const files = [...(event.target.files ?? [])];
    if (files.length === 0) return;
    setOwn({ kind: 'files', files });
    setOpen(false);
  };
  return (
    <>
      <button type="button" className={className} aria-label="Música" title="Música" onClick={() => setOpen(true)}>
        <span className="relative"><Music className={`size-5 ${own || following ? 'text-mango' : ''}`} />{isMuted && !own && <span aria-hidden className="absolute left-1/2 top-1/2 h-0.5 w-7 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded bg-white" />}</span>
      </button>
      {(own ?? following) && (
        <motion.section
          aria-label="Música de la mesa" drag dragControls={drag} dragListener={false} dragMomentum={false} dragElastic={0}
          className="fixed left-2 top-32 z-30 w-51 overflow-hidden rounded-2xl bg-night text-white shadow-2xl ring-2 ring-mango sm:w-64 lg:bottom-3 lg:left-3 lg:top-auto"
        >
          <div className="flex cursor-grab touch-none items-center pl-3 active:cursor-grabbing" onPointerDown={(e) => drag.start(e)}>
            <GripHorizontal aria-hidden className="size-5 shrink-0 opacity-60" />
            <span className="min-w-0 flex-1 truncate pl-2 text-sm font-medium">{own?.kind === 'files' ? 'Mis canciones' : 'Bachata'}</span>
            {(canChoose || own) && <button type="button" className={BAR} aria-label="Elegir canción" onClick={() => setOpen(true)}><ListMusic className="size-5" /></button>}
            {following && <button type="button" className={BAR} aria-label="Silenciar para mí" title="Silenciar para mí" onClick={() => setRoomMusic(false)}><VolumeX className="size-5" /></button>}
            {own && <button type="button" className={BAR} aria-label="Quitar la música" onClick={() => setOwn(null)}><X className="size-5" /></button>}
            {following && shared?.isHost && <button type="button" className={BAR} aria-label="Quitar la música para todos" title="Quitar la música para todos" onClick={() => shared.onChange(null)}><X className="size-5" /></button>}
          </div>
          {own?.kind === 'youtube' && <iframe key={own.start} title="Bachata en YouTube" src={playerUrl(own.start)} className="block h-50 w-full" allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" />}
          {own?.kind === 'files' && <OwnSongs key={own.files.map((f) => f.name).join()} files={own.files} />}
          {following && <RoomPlayer key={`${inRoom.track}-${inRoom.startedAt}`} music={inRoom} clockOffset={shared?.clockOffset ?? 0} />}
        </motion.section>
      )}
      <Modal open={open} title="Música de la mesa" onClose={() => setOpen(false)}>
        {shared && (
          <p className="mb-4">
            {canChoose ? 'La bachata que pongas suena para toda la sala.' : inRoom ? `${shared.host} puso bachata para toda la sala.` : `Cuando ${shared.host} ponga bachata, sonará aquí también.`}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
          {isMuted && <Button onClick={listenRoom}><Volume2 className="size-5" />Oír la de la sala</Button>}
          {canChoose && <Button onClick={() => start(Math.floor(Math.random() * BACHATAS.length))}><Shuffle className="size-5" />Poner bachata</Button>}
          {isMuted && shared?.isHost && <Button onClick={() => { shared.onChange(null); setOpen(false); }}><X className="size-5" />Quitarla para todos</Button>}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 font-medium ring-2 ring-line focus-within:ring-grape">
            <FolderOpen className="size-5" />Mis canciones
            <input type="file" accept="audio/*" multiple className="sr-only" onChange={pickFiles} />
          </label>
        </div>
        {canChoose && (
          <ul aria-label="Bachatas" className="mt-4 max-h-[45dvh] overflow-y-auto">
            {BACHATAS.map((b, i) => (
              <li key={b.id} className="border-t border-line">
                <button type="button" className="flex min-h-11 w-full items-baseline justify-between gap-3 py-2 text-left hover:underline" onClick={() => start(i)}>
                  <span className="font-medium">{b.title}</span><span className="text-right text-sm text-muted">{b.artist}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted">La bachata viene de YouTube, que puede poner anuncios. Tus canciones suenan solo para ti y no salen de este equipo.</p>
      </Modal>
    </>
  );
}
