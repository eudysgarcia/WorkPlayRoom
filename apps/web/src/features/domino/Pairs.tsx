import { PARTNERS, seating } from '@sopa/domino-engine';
import { DOMINO_BOTS } from '@sopa/shared';
import type { DominoRoomConfig, PlayerView } from '@sopa/shared';
import { Card, Segmented } from '../../components/ui';

/** Quién juega con quién. Las sillas que falten las ocupa la máquina. */
export function Pairs({ config, players, onChange }: { config: DominoRoomConfig; players: readonly PlayerView[]; onChange: ((partner: DominoRoomConfig['partner']) => void) | null }) {
  const names = seating(config.style, config.partner).map((order, seat) => players[order]?.nickname ?? `${DOMINO_BOTS[seat] ?? ''} (máquina)`);
  const [first] = players;
  // Dos sillas vacías son lo mismo para quien elige: basta con ofrecer una.
  const options = PARTNERS.filter((n) => n <= players.length).map((n) => ({ value: n, label: players[n]?.nickname ?? 'La máquina' }));
  const value = Math.min(config.partner, players.length) as DominoRoomConfig['partner'];
  return (
    <Card className="grid gap-4">
      <h2 className="text-2xl">Parejas</h2>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center font-medium">
        <p className="min-w-0 break-words rounded-2xl bg-taro/20 p-3">{names[0]}<br />{names[2]}</p>
        <span className="font-display text-xl font-extrabold text-muted">vs.</span>
        <p className="min-w-0 break-words rounded-2xl bg-coral/20 p-3">{names[1]}<br />{names[3]}</p>
      </div>
      {onChange && options.length > 1 && <Segmented label={`${first?.nickname ?? ''} juega con`} value={value} onChange={onChange} options={options} />}
    </Card>
  );
}
