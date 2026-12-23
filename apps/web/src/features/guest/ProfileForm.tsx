import { NICKNAME_MAX, nicknameSchema } from '@sopa/shared';
import { useState } from 'react';
import { Avatar, AVATARS } from '../../components/Avatar';
import { Button, INPUT } from '../../components/ui';
import { useProfile } from '../../stores/profile';

export function ProfileForm({ submitLabel, onSaved, busy = false }: { submitLabel: string; onSaved: () => void; busy?: boolean }) {
  const profile = useProfile();
  const [nickname, setNickname] = useState(profile.nickname);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [error, setError] = useState(false);

  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = nicknameSchema.safeParse(nickname);
        setError(!parsed.success);
        if (!parsed.success) return;
        profile.save(parsed.data, avatar);
        onSaved();
      }}
    >
      <div className="flex items-center gap-4">
        <Avatar key={avatar} index={avatar} size={84} className="animate-pop" />
        <label className="min-w-0 flex-1">
          <span className="mb-2 block font-medium text-muted">Tu nombre</span>
          <input
            className={INPUT} value={nickname} maxLength={NICKNAME_MAX} autoComplete="nickname" aria-invalid={error}
            onChange={(e) => setNickname(e.target.value)}
          />
        </label>
      </div>
      {error && <p role="alert" className="font-medium text-coral-text">Escribe un nombre de hasta {NICKNAME_MAX} letras.</p>}
      <fieldset className="min-w-0">
        <legend className="mb-2 font-medium text-muted">Tu bebida</legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {AVATARS.map((a, i) => (
            <label key={a.name} title={a.name} className="cursor-pointer justify-self-center">
              <input type="radio" name="avatar" className="peer sr-only" checked={i === avatar} onChange={() => setAvatar(i)} aria-label={a.name} />
              <span className="block rounded-full p-0.5 ring-taro sm:p-1 transition-transform hover:scale-105 peer-checked:ring-4 peer-focus-visible:outline-3 peer-focus-visible:outline-pea-deep">
                <Avatar index={i} size={54} className="h-auto max-w-full" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" busy={busy} className="justify-self-start">{submitLabel}</Button>
    </form>
  );
}
