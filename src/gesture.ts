/** A press on the card art counts as a tap inside this radius. */
export const TAP_SLOP_PX = 10;

/** A press counts as a tap only when it is released within this time. */
export const TAP_MAX_MS = 300;

export function isCardTap(dx: number, dy: number, elapsedMs: number): boolean {
  if (elapsedMs < 0 || elapsedMs > TAP_MAX_MS) return false;
  return Math.hypot(dx, dy) < TAP_SLOP_PX;
}
