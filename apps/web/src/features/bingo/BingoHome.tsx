import { GameHome } from '../home/GameHome';
import { BingoArt } from '../panel/BingoArt';

export function BingoHome() {
  return <GameHome game="bingo" title={<>Bin<span className="text-taro-text">go</span></>} art={<BingoArt />} />;
}
