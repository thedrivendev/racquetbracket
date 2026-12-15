/** Longest court label accepted, in characters. */
export const COURT_LABEL_MAX = 40;

/** Display name for court `n` (1-based): its saved label, or "Court n" when it has none. */
export function courtName(n: number, labels?: readonly (string | null)[] | null): string {
  return labels?.[n - 1]?.trim() || `Court ${n}`;
}
