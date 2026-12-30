import { useDomino } from '../../stores/domino';
import { GameHome } from '../home/GameHome';
import { DominoArt } from '../panel/DominoArt';

export function DominoHome() {
  const unfinished = useDomino((s) => s.game !== null);
  return <GameHome game="domino" title={<>Domi<span className="text-taro-text">nó</span></>} art={<DominoArt />} unfinished={unfinished} />;
}
