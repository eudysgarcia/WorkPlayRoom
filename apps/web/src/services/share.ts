export function inviteLink(code: string): string {
  return `${location.origin}${location.pathname}#/room/${code}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Menú nativo de compartir si existe; si no, copia. Devuelve qué ocurrió. */
export async function shareText(text: string, url?: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text, ...(url && { url }) });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(url ? `${text} ${url}` : text)) ? 'copied' : 'failed';
}
