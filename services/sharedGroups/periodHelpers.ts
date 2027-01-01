import type { SharedGroupMember } from 'db/schema';
import { getMonthRange } from 'utils/calendar';

/**
 * Resolves the `effectiveFrom` and `replaceUntil` timestamps for a split snapshot
 * anchored to `(year, month)`, ensuring it orders after any member archived in that month.
 */
export function resolvePeriodEffectiveFrom(
  members: Pick<SharedGroupMember, 'archivedAt'>[],
  year: number,
  month: number,
  now: number
): { effectiveFrom: number; replaceUntil: number } {
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
  let latestArchiveInMonth = -1;
  for (const m of members) {
    if (
      m.archivedAt != null &&
      m.archivedAt >= monthStart &&
      m.archivedAt <= monthEnd &&
      m.archivedAt > latestArchiveInMonth
    ) {
      latestArchiveInMonth = m.archivedAt;
    }
  }
  const effectiveFrom =
    latestArchiveInMonth >= monthStart ? latestArchiveInMonth + 1 : monthStart;
  return {
    effectiveFrom,
    replaceUntil: Math.max(monthEnd, now),
  };
}
