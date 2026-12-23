import { z } from 'zod';

const env = z
  .object({
    VITE_APP_ENV: z.enum(['development', 'preview', 'production']).default('production'),
    VITE_API_URL: z.string().default(''),
    VITE_WS_URL: z.string().default(''),
  })
  .parse(import.meta.env);

const trim = (url: string): string => url.replace(/\/+$/, '');

export const config = {
  appEnv: env.VITE_APP_ENV,
  apiUrl: trim(env.VITE_API_URL),
  wsUrl: trim(env.VITE_WS_URL),
} as const;

/** Una compilación sin servidor sigue sirviendo para jugar en solitario; la interfaz lo indica. */
export const isMultiplayerConfigured = config.apiUrl !== '' && config.wsUrl !== '';
