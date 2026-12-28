import { useQuince } from '../../stores/quince';
import { GameHome } from '../home/GameHome';
import { QuinceArt } from '../panel/QuinceArt';

export function QuinceHome() {
  const unfinished = useQuince((s) => s.game !== null);
  return <GameHome game="quince" title={<>Quin<span className="text-taro-text">ce</span></>} art={<QuinceArt />} unfinished={unfinished} />;
}
