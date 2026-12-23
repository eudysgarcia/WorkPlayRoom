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
        <Message title="Se derramó la sopa" action={<Button onClick={() => location.reload()}>Recargar</Button>}>
          Algo falló al mostrar esta pantalla. Si estabas en una partida, recarga y vuelve a tu sitio.
        </Message>
      </main>
    );
  }
}
