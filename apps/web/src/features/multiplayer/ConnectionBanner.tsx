import { WifiOff } from 'lucide-react';
import type { ConnectionStatus } from '../../services/room-client';

export function ConnectionBanner({ status }: { status: ConnectionStatus | null }) {
  if (status !== 'reconnecting') return null;
  return (
    <div role="alert" className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-coral px-4 py-2 font-medium text-night">
      <WifiOff className="size-5 animate-pulse" aria-hidden /> Se cortó la conexión. Guardamos tu sitio mientras vuelves…
    </div>
  );
}
