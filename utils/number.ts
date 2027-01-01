/**
 * Rounds a monetary or percentage value to 2 decimal places avoiding floating-point drift.
 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
