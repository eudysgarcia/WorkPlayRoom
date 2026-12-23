import { ballName } from '@sopa/bingo-engine';
import { useEffect, useRef } from 'react';
import { playSound } from '../../services/sound';
import { useBingo } from '../../stores/bingo';

export const canSpeak = 'speechSynthesis' in globalThis;

function speak(text: string): void {
  if (!canSpeak) return;
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'es';
  // Si la voz va atrasada, lo que importa es la bola nueva.
  speechSynthesis.cancel();
  speechSynthesis.speak(words);
}

/** Canta cada bola nueva. Al recargar no repite la que ya estaba. */
export function useAnnounce(called: readonly number[]): void {
  const count = called.length;
  const last = called[count - 1];
  const heard = useRef(count);
  useEffect(() => {
    if (count <= heard.current || last === undefined) return;
    heard.current = count;
    playSound('tick');
    if (useBingo.getState().voice) speak(ballName(last).replace(' ', ', '));
  }, [count, last]);
}
