import { useCruzao } from '../../stores/cruzao';
import { GameHome } from '../home/GameHome';
import { CruzaoArt } from '../panel/CruzaoArt';

export function CruzaoHome() {
  const unfinished = useCruzao((s) => s.game !== null);
  return <GameHome game="cruzao" title={<>Cru<span className="text-taro-text">zao</span></>} art={<CruzaoArt />} unfinished={unfinished} daily />;
}
