import type { Word } from '@sopa/engine';
import { wordColor } from './colors';

interface WordListProps {
  words: readonly Word[];
  found: ReadonlySet<string>;
}

export function WordList({ words, found }: WordListProps) {
  return (
    <ul aria-label="Palabras por encontrar" className="flex flex-wrap gap-1.5 lg:gap-2">
      {words.map((word, i) => {
        const done = found.has(word.letters);
        return (
          <li
            key={word.letters}
            data-found={done}
            className={`rounded-full px-3 py-1.5 text-sm font-medium leading-none transition-colors sm:text-base sm:leading-none lg:px-4 lg:py-2 ${done ? 'animate-pop text-night line-through decoration-2' : 'bg-surface'}`}
            style={done ? { background: wordColor(i) } : undefined}
          >
            {word.display}
            {done && <span className="sr-only"> (encontrada)</span>}
          </li>
        );
      })}
    </ul>
  );
}
