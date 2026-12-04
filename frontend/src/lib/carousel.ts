/** Borne un index entre la première et la dernière carte. */
export function clampIndex(index: number, length: number): number {
  return Math.min(length - 1, Math.max(0, index))
}
