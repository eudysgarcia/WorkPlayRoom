import { Component } from 'react';
import type { ReactNode } from 'react';
import { Button, Message } from '../components/ui';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-dvh place-items-center px-5">
        <Message title="Se derramó la sopa" action={
          <div className="flex flex-wrap justify-center gap-4">
            <Button onClick={() => location.reload()}>Recargar</Button>
            <Button tone="plain" onClick={() => { location.hash = '/'; location.reload(); }}>Volver al inicio</Button>
          </div>
        }>
          Algo falló al mostrar esta pantalla. Si estabas en una partida, recarga y vuelve a tu sitio. Si se repite, vuelve al inicio.
        </Message>
      </main>
    );
  }
}
