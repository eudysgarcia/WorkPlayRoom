import { FolderOpen, GripHorizontal, ListMusic, Music, Shuffle, X } from 'lucide-react';
import { motion, useDragControls } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Button, Modal } from '../../components/ui';
import { BACHATAS, playerUrl } from './bachatas';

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

/**
 * La música de la mesa. No se conecta con YouTube hasta que alguien elige una canción, y suena solo en su equipo.
 * El video queda siempre a la vista, como piden las condiciones de YouTube; por eso se puede mover, pero no esconder.
 */
export function Radio({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<Playing | null>(null);
  const drag = useDragControls();
  const play = (next: Playing): void => {
    setPlaying(next);
    setOpen(false);
  };
  const pickFiles = (event: ChangeEvent<HTMLInputElement>): void => {
    const files = [...(event.target.files ?? [])];
    if (files.length > 0) play({ kind: 'files', files });
  };
  return (
    <>
      <button type="button" className={className} aria-label="Música" title="Música" onClick={() => setOpen(true)}><Music className={`size-5 ${playing ? 'text-mango' : ''}`} /></button>
      {playing && (
        <motion.section
          aria-label="Música de la mesa" drag dragControls={drag} dragListener={false} dragMomentum={false} dragElastic={0}
          className="fixed left-2 top-32 z-30 w-51 sm:w-64 overflow-hidden rounded-2xl bg-night text-white shadow-2xl ring-2 ring-mango lg:bottom-3 lg:left-3 lg:top-auto"
        >
          <div className="flex cursor-grab touch-none items-center pl-3 active:cursor-grabbing" onPointerDown={(e) => drag.start(e)}>
            <GripHorizontal aria-hidden className="size-5 opacity-60" />
            <span className="flex-1 pl-2 text-sm font-medium">{playing.kind === 'youtube' ? 'Bachata' : 'Mis canciones'}</span>
            <button type="button" className={BAR} aria-label="Elegir canción" onClick={() => setOpen(true)}><ListMusic className="size-5" /></button>
            <button type="button" className={BAR} aria-label="Quitar la música" onClick={() => setPlaying(null)}><X className="size-5" /></button>
          </div>
          {playing.kind === 'youtube'
            ? <iframe key={playing.start} title="Bachata en YouTube" src={playerUrl(playing.start)} className="block h-50 w-full" allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin" />
            : <OwnSongs key={playing.files.map((f) => f.name).join()} files={playing.files} />}
        </motion.section>
      )}
      <Modal open={open} title="Música de la mesa" onClose={() => setOpen(false)}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-4">
          <Button onClick={() => play({ kind: 'youtube', start: Math.floor(Math.random() * BACHATAS.length) })}><Shuffle className="size-5" />Poner bachata</Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 font-medium ring-2 ring-line focus-within:ring-grape">
            <FolderOpen className="size-5" />Mis canciones
            <input type="file" accept="audio/*" multiple className="sr-only" onChange={pickFiles} />
          </label>
        </div>
        <ul aria-label="Bachatas" className="mt-4 max-h-[45dvh] overflow-y-auto">
          {BACHATAS.map((b, i) => (
            <li key={b.id} className="border-t border-line">
              <button type="button" className="flex min-h-11 w-full items-baseline justify-between gap-3 py-2 text-left hover:underline" onClick={() => play({ kind: 'youtube', start: i })}>
                <span className="font-medium">{b.title}</span><span className="text-right text-sm text-muted">{b.artist}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">Suena solo para ti. La lista viene de YouTube, que puede poner anuncios; tus canciones no salen de este equipo.</p>
      </Modal>
    </>
  );
}
