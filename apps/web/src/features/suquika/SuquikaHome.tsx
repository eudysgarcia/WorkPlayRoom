import { useSuquika } from '../../stores/suquika';
import { GameHome } from '../home/GameHome';
import { SuquikaArt } from '../panel/SuquikaArt';

export function SuquikaHome() {
  const unfinished = useSuquika((s) => s.game !== null);
  return <GameHome game="suquika" title={<>Su<span className="text-taro-text">quika</span></>} art={<SuquikaArt className="-rotate-6" />} unfinished={unfinished} />;
}
