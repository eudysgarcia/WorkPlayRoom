import { ROOM_NAME_MAX, roomNameSchema } from '@sopa/shared';
import type { RoomConfig } from '@sopa/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { presetConfig } from '../../components/PuzzleFields';
import { Button, Card, INPUT } from '../../components/ui';
import { api, ApiError } from '../../services/api';
import { isMultiplayerConfigured } from '../../services/config';
import { ensureSession } from '../../services/session';
import { useProfile } from '../../stores/profile';
import { toast } from '../../stores/toasts';
import { ProfileForm } from '../guest/ProfileForm';
import { NotConfigured } from './NotConfigured';
import { RoomConfigFields } from './RoomConfigFields';

export function CreateRoomPage() {
  const navigate = useNavigate();
  const { confirmed, nickname } = useProfile();
  const [name, setName] = useState<string | null>(null);
  const [config, setConfig] = useState<RoomConfig>(() => ({ ...presetConfig('media'), mode: 'race', durationSec: 180, maxPlayers: 8 }));
  const [busy, setBusy] = useState(false);
  if (!isMultiplayerConfigured) return <NotConfigured />;

  if (!confirmed) {
    return (
      <div className="mx-auto grid max-w-xl gap-5">
        <h1 className="text-4xl">Primero, ¿quién eres?</h1>
        <Card><ProfileForm submitLabel="Continuar" onSaved={() => undefined} /></Card>
      </div>
    );
  }

  const create = async (): Promise<void> => {
    const parsed = roomNameSchema.safeParse(name ?? '');
    setBusy(true);
    try {
      const { token } = await ensureSession();
      const { code } = await api.createRoom(token, { name: parsed.success ? parsed.data : `Sala de ${nickname}`.slice(0, ROOM_NAME_MAX), config });
      void navigate(`/room/${code}`, { replace: true });
    } catch (error) {
      setBusy(false);
      toast(error instanceof ApiError ? error.message : 'No se pudo crear la sala.', 'bad');
    }
  };

  return (
    <form className="mx-auto grid max-w-2xl gap-5" onSubmit={(e) => { e.preventDefault(); void create(); }}>
      <h1 className="text-4xl">Crear una sala</h1>
      <Card className="grid gap-6">
        <label>
          <span className="mb-2 block font-medium text-muted">Nombre de la sala</span>
          <input className={INPUT} value={name ?? ''} maxLength={ROOM_NAME_MAX} placeholder={`Sala de ${nickname}`} onChange={(e) => setName(e.target.value)} />
        </label>
        <RoomConfigFields value={config} onChange={setConfig} />
      </Card>
      <Button type="submit" busy={busy} size="lg">Crear sala</Button>
    </form>
  );
}
