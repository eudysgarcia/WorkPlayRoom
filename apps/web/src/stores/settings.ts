import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePreference = 'system' | 'light' | 'dark';

interface SettingsState {
  theme: ThemePreference;
  sound: boolean;
  /** Si se oye la música que el anfitrión pone en la sala. */
  roomMusic: boolean;
  setTheme: (theme: ThemePreference) => void;
  setSound: (sound: boolean) => void;
  setRoomMusic: (roomMusic: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      sound: false,
      roomMusic: true,
      setTheme: (theme) => set({ theme }),
      setSound: (sound) => set({ sound }),
      setRoomMusic: (roomMusic) => set({ roomMusic }),
    }),
    { name: 'sopa-boba:ajustes', version: 1 },
  ),
);

/** Mantiene `data-theme` al día con la elección y con el sistema. */
export function watchTheme(): void {
  const media = matchMedia('(prefers-color-scheme: dark)');
  const apply = (): void => {
    const { theme } = useSettings.getState();
    const dark = theme === 'dark' || (theme === 'system' && media.matches);
    document.documentElement.dataset['theme'] = dark ? 'dark' : 'light';
  };
  media.addEventListener('change', apply);
  useSettings.subscribe(apply);
  apply();
}
