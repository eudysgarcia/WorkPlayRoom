import { ERROR_MESSAGES, ROOM_CODE_LENGTH, roomCodeSchema } from '@sopa/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, Card, INPUT } from '../../components/ui';
import { api, ApiError } from '../../services/api';
import { isMultiplayerConfigured } from '../../services/config';
import { useProfile } from '../../stores/profile';
import { NotConfigured } from './NotConfigured';

export function JoinPage() {
  const navigate = useNavigate();
  const token = useProfile((s) => s.session?.token);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!isMultiplayerConfigured) return <NotConfigured />;

  const join = async (): Promise<void> => {
    // También vale pegar el enlace completo.
    const code = roomCodeSchema.safeParse(/room\/([^/?#\s]+)/.exec(text)?.[1] ?? text);
    if (!code.success) return setError(`Los códigos tienen ${ROOM_CODE_LENGTH} letras y números. Revísalo.`);
    setBusy(true);
    setError(null);
    try {
      const preview = await api.previewRoom(code.data, token);
      if (preview.blocked) setError(ERROR_MESSAGES[preview.blocked]);
      else void navigate(`/room/${code.data}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo consultar la sala.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="mx-auto grid max-w-md gap-5" onSubmit={(e) => { e.preventDefault(); void join(); }} noValidate>
      <h1 className="text-4xl">Unirme a una sala</h1>
      <Card className="grid gap-5">
        <label>
          <span className="mb-2 block font-medium text-muted">Código de la sala</span>
          <input
            className={`${INPUT} py-3 text-center font-display text-4xl font-extrabold uppercase tracking-[0.2em] placeholder:text-line`}
            value={text} onChange={(e) => { setText(e.target.value); setError(null); }}
            placeholder="A82K9B" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={error !== null}
          />
        </label>
        {error && <p role="alert" className="font-medium text-coral-text">{error}</p>}
        <Button type="submit" tone="coral" busy={busy} disabled={text.trim() === ''}>Buscar sala</Button>
      </Card>
    </form>
  );
}
