/** Lo que puede valer cada respuesta. Lo decide la gente, nunca el programa. */
export const STOP_POINTS = [0, 25, 50, 100] as const;
export type StopPoints = (typeof STOP_POINTS)[number];
export const TOP_POINTS = 100;
