import { useTermine } from '../../stores/termine';
import { GameHome } from '../home/GameHome';
import { TermineArt } from '../panel/TermineArt';

export function TermineHome() {
  const unfinished = useTermine((s) => s.game !== null);
  return <GameHome game="termine" title={<>Ter<span className="text-taro-text">mine</span></>} art={<TermineArt />} unfinished={unfinished} daily />;
}
