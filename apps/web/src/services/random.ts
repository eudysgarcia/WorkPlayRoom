/** `crypto.randomUUID` solo existe en contextos seguros; esto también vale en la red local. */
export function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
