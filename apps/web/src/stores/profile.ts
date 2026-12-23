import { AVATAR_COUNT } from '@sopa/shared';
import type { SessionResponse } from '@sopa/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { randomId } from '../services/random';

const FIRST = ['Perla', 'Taza', 'Letra', 'Sorbete', 'Burbuja', 'Cuchara'];
const SECOND = ['Veloz', 'Feliz', 'Audaz', 'Genial', 'Tenaz', 'Sutil'];
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)] as T;

interface ProfileState {
  /** Identificador local de invitado. No es una credencial. */
  guestId: string;
  nickname: string;
  avatar: number;
  /** `false` hasta que la persona confirma nombre y avatar. */
  confirmed: boolean;
  session: SessionResponse | null;
  save: (nickname: string, avatar: number) => void;
  setSession: (session: SessionResponse | null) => void;
}

export const useProfile = create<ProfileState>()(
  persist(
    (set) => ({
      guestId: randomId(),
      nickname: `${pick(FIRST)} ${pick(SECOND)}`,
      avatar: Math.floor(Math.random() * AVATAR_COUNT),
      confirmed: false,
      session: null,
      save: (nickname, avatar) => set({ nickname, avatar, confirmed: true }),
      setSession: (session) => set({ session }),
    }),
    { name: 'sopa-boba:perfil', version: 1 },
  ),
);

// Fija desde la primera visita la identidad generada al azar.
if (typeof localStorage !== 'undefined' && !localStorage.getItem('sopa-boba:perfil')) useProfile.setState({});
