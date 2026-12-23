import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Board } from '../../apps/web/src/features/gameplay/Board';
import { matchWord } from '../../apps/web/src/features/gameplay/reading';
import { WordList } from '../../apps/web/src/features/gameplay/WordList';

const ROWS = ['GATOXXXX', ...Array.from({ length: 7 }, () => 'XXXXXXXX')];
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  Element.prototype.setPointerCapture = () => undefined;
  Element.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 800 }) as DOMRect;
});
afterEach(cleanup);

const at = (col: number, row: number) => ({ pointerId: 1, button: 0, clientX: col * 100 + 50, clientY: row * 100 + 50 });

describe('Board', () => {
  it('arrastra, ajusta a la recta y entrega los extremos', () => {
    const onSelect = vi.fn(() => true);
    render(<Board rows={ROWS} marks={[]} onSelect={onSelect} />);
    const grid = screen.getByRole('grid');
    fireEvent.pointerDown(grid, at(0, 0));
    fireEvent.pointerMove(grid, at(2, 0));
    expect(screen.getByText('GAT')).toBeTruthy();
    fireEvent.pointerUp(grid, { ...at(3, 0), clientY: 120 }); // el dedo termina una fila más abajo
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ row: 0, col: 0 }, { row: 0, col: 3 });
  });
  it('ignora toques sueltos, un segundo dedo, cancelaciones y el estado deshabilitado', () => {
    const onSelect = vi.fn(() => true);
    const { rerender } = render(<Board rows={ROWS} marks={[]} onSelect={onSelect} />);
    const grid = screen.getByRole('grid');
    fireEvent.pointerDown(grid, at(0, 0));
    fireEvent.pointerUp(grid, at(0, 0));
    fireEvent.pointerDown(grid, at(0, 0));
    fireEvent.pointerUp(grid, { ...at(3, 0), pointerId: 2 });
    fireEvent.pointerCancel(grid, at(3, 0));
    fireEvent.pointerUp(grid, at(3, 0));
    rerender(<Board rows={ROWS} marks={[]} onSelect={onSelect} disabled />);
    fireEvent.pointerDown(grid, at(0, 0));
    fireEvent.pointerUp(grid, at(3, 0));
    expect(onSelect).not.toHaveBeenCalled();
  });
});

it('matchWord lee en ambos sentidos', () => {
  const words = [{ display: 'GATO', letters: 'GATO' }];
  expect(matchWord(ROWS, words, { row: 0, col: 3 }, { row: 0, col: 0 })).toBe(0);
  expect(matchWord(ROWS, words, { row: 0, col: 0 }, { row: 0, col: 2 })).toBe(-1);
});

it('WordList conserva la ortografía y anuncia las encontradas', () => {
  render(<WordList words={[{ display: 'ÁRBOL', letters: 'ARBOL' }, { display: 'PIÑA', letters: 'PIÑA' }]} found={new Set(['ARBOL'])} />);
  expect(screen.getByText('ÁRBOL').textContent).toContain('encontrada');
  expect(screen.getByText('PIÑA').dataset['found']).toBe('false');
});
