/** Lo que se usa del reproductor oficial: https://developers.google.com/youtube/iframe_api_reference */
export interface YouTubePlayer {
  loadVideoById: (video: { videoId: string; startSeconds: number }) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  playVideo: () => void;
  destroy: () => void;
}
interface YouTubeApi {
  Player: new (element: HTMLElement, options: {
    host: string; width: string; height: string; videoId: string;
    playerVars: Record<string, string | number>;
    events: { onReady: () => void; onError: () => void };
  }) => YouTubePlayer;
}
declare global {
  interface Window { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void }
}

export const PLAYER_STATE = { ended: 0, playing: 1, paused: 2, buffering: 3 } as const;

let api: Promise<YouTubeApi> | null = null;

/** Descarga el reproductor la primera vez que hace falta, y nunca antes. */
export function loadYouTube(): Promise<YouTubeApi> {
  api ??= new Promise<YouTubeApi>((resolve, reject) => {
    const script = document.createElement('script');
    window.onYouTubeIframeAPIReady = () => (window.YT ? resolve(window.YT) : reject(new Error('YouTube no cargó')));
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      script.remove();
      api = null;
      reject(new Error('YouTube no cargó'));
    };
    document.head.append(script);
  });
  return api;
}
