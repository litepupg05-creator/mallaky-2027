/* Tiny event bus so any scene can trigger 3D effects without prop drilling. */
export type WorldEvent = "gold" | "petals" | "fireworks";

export function emit(name: WorldEvent, detail: Record<string, unknown> = {}) {
  window.dispatchEvent(new CustomEvent(`cinema:${name}`, { detail }));
}

export function on(name: WorldEvent, fn: (detail: Record<string, unknown>) => void) {
  const handler = (e: Event) => fn((e as CustomEvent).detail ?? {});
  window.addEventListener(`cinema:${name}`, handler);
  return () => window.removeEventListener(`cinema:${name}`, handler);
}
