import type { Env } from '../env';

export function isAllowedOrigin(env: Env, origin: string | null): origin is string {
  return origin !== null && env.ALLOWED_ORIGINS.split(',').some((o) => o.trim() === origin);
}

export function withCors(response: Response, origin: string): Response {
  const out = new Response(response.body, response);
  out.headers.set('access-control-allow-origin', origin);
  out.headers.append('vary', 'Origin');
  return out;
}

export function preflight(origin: string): Response {
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, PUT',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '86400',
      vary: 'Origin',
    },
  });
}
