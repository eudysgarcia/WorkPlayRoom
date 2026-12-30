import { place, RULES } from '@sopa/domino-engine';
import type { Move, Seat, TableView } from '@sopa/domino-engine';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useSize } from '../../hooks/useSize';
import { Cups } from './Cups';
import { layoutChain } from './layout';
import type { Spot } from './layout';
import { TableTile } from './Tile';

export type Side = 'bottom' | 'right' | 'top' | 'left';
const SIDES: Readonly<Record<number, readonly Side[]>> = { 2: ['bottom', 'top'], 3: ['bottom', 'right', 'left'], 4: ['bottom', 'right', 'top', 'left'] };

/** Dónde se sienta cada quien visto desde la silla propia: se juega hacia la derecha. */
export function sideOfTable(table: TableView, seat: Seat): Side {
  const { seats } = RULES[table.mode];
  return SIDES[seats]?.[(seat - table.seat + seats) % seats] ?? 'top';
}

function Rack({ side, count, unit }: { side: Side; count: number; unit: number }) {
  const upright = side === 'top';
  const [long, short] = [unit * 11, unit * 1.75];
  const place: CSSProperties = upright
    ? { width: long, height: short, left: '50%', marginLeft: -long / 2, top: unit * 0.35 }
    : { height: long, width: short, top: '50%', marginTop: -long / 2, [side]: unit * 0.35, flexDirection: 'column' };
  return (
    <div className="dm-rack" style={place}>
      {Array.from({ length: count }, (_, i) => <span key={i} className="dm-back min-h-0 min-w-0" style={upright ? { flex: `0 1 ${unit * 1.05}px`, height: unit * 1.35 } : { flex: `0 1 ${unit * 1.05}px`, width: unit * 1.35 }} />)}
    </div>
  );
}

interface BoardProps {
  table: TableView;
  /** Jugadas posibles de la ficha elegida, para señalarlas en la mesa. */
  options: readonly Move[];
  onPlay: (move: Move) => void;
}

/** La mesa en perspectiva, con lo que hay puesto y las fichas boca abajo de los demás. */
export function Board({ table, options, onPlay }: BoardProps) {
  const [ref, { width: w, height: h }] = useSize<HTMLDivElement>();
  // Lo que ya estaba puesto al llegar no se vuelve a lanzar.
  const [first] = useState(table.step);
  const { fives, seats } = RULES[table.mode];
  const portrait = w < 700 || w < h;
  const tilt = portrait ? 14 : 24;
  const tableW = Math.min(portrait ? w * 0.9 : (w - 230) / 1.1, 1180);
  const tableH = Math.max(120, (h - (portrait ? 30 : 40) - (portrait || seats === 3 ? 0 : 34)) / Math.cos((tilt * Math.PI) / 180) * 0.94);
  // Media ficha de las que están de adorno en el marco.
  const unit = portrait ? Math.min(28, w / 26) : Math.min(26, tableH / 19);
  const rail = { x: seats === 2 && portrait ? 16 : unit * 2.4, top: seats === 3 ? unit * 1.1 : unit * 2.4, bottom: unit * 1.1 };
  const felt = { w: tableW - rail.x * 2, h: tableH - rail.top - rail.bottom };

  const [across, down] = portrait ? [12, 14] : [22, 7.5];
  const layout = (chain: Parameters<typeof layoutChain>[0]): Spot[] => layoutChain(chain, fives && !portrait ? 26 : across, fives ? (portrait ? 18 : 10) : down);
  const spots = layout(table);
  const ghosts = options.length > 1 ? options.flatMap((move) => {
    const after = place(table, move, table.seat);
    const spot = after.spinner === table.spinner ? layout(after).find((s) => s.placed.tile === move.tile) : undefined;
    return spot ? [{ move, spot }] : [];
  }) : [];
  const all = [...spots, ...ghosts.map((g) => g.spot)];
  const right = (s: Spot): number => s.x + (s.vertical ? 1 : 2);
  const bottom = (s: Spot): number => s.y + (s.vertical ? 2 : 1);
  const box = {
    left: Math.min(-across / 2, ...all.map((s) => s.x)), right: Math.max(across / 2, ...all.map(right)),
    top: Math.min(-down / 2, ...all.map((s) => s.y)), bottom: Math.max(down / 2, ...all.map(bottom)),
  };
  const [spanX, spanY] = [box.right - box.left + 0.9, box.bottom - box.top + 0.9];
  const u = Math.max(4, Math.min(felt.w / spanX, felt.h / spanY));
  const at = (s: Spot): CSSProperties => ({
    left: felt.w / 2 + (s.x - (box.left + box.right) / 2) * u,
    top: felt.h / 2 + (s.y - (box.top + box.bottom) / 2) * u,
    width: (s.vertical ? 1 : 2) * u,
    height: (s.vertical ? 2 : 1) * u,
  });
  const from = (seat: Seat): CSSProperties => {
    const side = sideOfTable(table, seat);
    return { '--from-x': `${side === 'left' ? -tableW / 2 : side === 'right' ? tableW / 2 : 0}px`, '--from-y': `${side === 'top' ? -tableH / 2 : side === 'bottom' ? tableH / 2 : 0}px` } as CSSProperties;
  };
  const read = [table.line, table.up, table.down].map((row) => row.map((p) => `${p.left}-${p.right}`).join(' '));
  return (
    <div ref={ref} className="dm-stage min-h-0" data-testid="felt">
      {w > 0 && (
        <div className="dm-table" style={{ top: portrait || seats === 3 ? '50%' : 'calc(50% + 17px)', width: tableW, height: tableH, '--tilt': `${tilt}deg`, '--u': `${u}px` } as CSSProperties}>
          {table.counts.map((count, seat) => seat !== table.seat && <Rack key={seat} side={sideOfTable(table, seat as Seat)} count={count} unit={unit} />)}
          <Cups size={unit * (portrait ? 2 : 2.7)} />
          <div className="dm-felt" style={{ left: rail.x, top: rail.top, width: felt.w, height: felt.h }}>
            {/* Lo mismo, en palabras. */}
            <p className="sr-only" data-testid="line" data-line={read[0]} data-arms={`${read[1]}|${read[2]}`}>{read[0] ? `En la mesa: ${read.filter(Boolean).join(', y en la cruz ')}` : 'Mesa vacía'}</p>
            {spots.map((s) => {
              const { tile, seat } = s.placed;
              const isLast = tile === table.lastTile;
              return (
                <div key={`${table.hand}-${tile}`} aria-hidden className="dm-spot" style={at(s)}>
                  <div className={`dm-body ${isLast && table.step > first ? 'dm-thrown' : ''}`} style={from(seat)}><TableTile faces={s.faces} vertical={s.vertical} isLast={isLast} /></div>
                </div>
              );
            })}
            {ghosts.map(({ move, spot }) => <button key={move.end} type="button" tabIndex={-1} aria-hidden className="dm-target" style={at(spot)} onClick={() => onPlay(move)} />)}
          </div>
          {RULES[table.mode].draw && (
            <div className="absolute flex items-end gap-1" style={{ left: unit * 0.4, bottom: unit * 0.3 }}>
              <span className="relative block" style={{ width: unit * 1.5, height: unit * 1.9 }}>
                {Array.from({ length: Math.min(3, table.pozo) }, (_, i) => <span key={i} className="dm-back absolute inset-0" style={{ transform: `translate(${i * 2}px, ${i * -4}px)` }} />)}
              </span>
              {/* Al triple y reducido, como las fichas, para que se lea nítido. */}
              <span className="relative block h-5 w-16"><span className="absolute left-0 top-0 origin-top-left scale-[0.33333] rounded-full will-change-transform bg-night px-7 py-1.5 text-[2.3rem] leading-tight font-bold whitespace-nowrap" data-testid="pozo">Pozo {table.pozo}</span></span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
