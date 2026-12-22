
export const MONTH_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
] as const;

export const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const;

export interface BillingCycle {
  /** Cycle start timestamp (inclusive, midnight) */
  startTs: number;
  /** Cycle end timestamp (inclusive, 23:59:59.999) */
  endTs: number;
  /** Human-readable label: "10 Mar – 10 Apr" */
  label: string;
  /** true when today has already passed the cycle endTs */
  isClosed: boolean;
}

/**
 * Computes the current billing cycle for the given closing day.
 *
 * Rule:
 * - `today.date < closingDay`  → cycle started in the previous month
 * - `today.date >= closingDay` → cycle started in the current month
 *
 * Returns `null` when `closingDay` is null/undefined.
 */
export function getCurrentBillingCycle(
  closingDay: number | null | undefined,
  now: Date = new Date(),
): BillingCycle | null {
  if (!closingDay) return null;

  const d = now.getDate();
  const m = now.getMonth();
  const y = now.getFullYear();

  let startY: number, startM: number;
  let nextCycleY: number, nextCycleM: number;

  if (d < closingDay) {
    if (m === 0) { startY = y - 1; startM = 11; }
    else { startY = y; startM = m - 1; }
    nextCycleY = y; nextCycleM = m;
  } else {
    startY = y; startM = m;
    if (m === 11) { nextCycleY = y + 1; nextCycleM = 0; }
    else { nextCycleY = y; nextCycleM = m + 1; }
  }

  const effectiveStartDay = Math.min(
    closingDay,
    new Date(startY, startM + 1, 0).getDate(),
  );

  const startDate = new Date(startY, startM, effectiveStartDay, 0, 0, 0, 0);

  const effectiveNextDay = Math.min(
    closingDay,
    new Date(nextCycleY, nextCycleM + 1, 0).getDate(),
  );
  const nextCycleStartDate = new Date(nextCycleY, nextCycleM, effectiveNextDay, 0, 0, 0, 0);

  const endDate = new Date(nextCycleStartDate.getTime() - 1);

  const startTs = startDate.getTime();
  const endTs = endDate.getTime();
  const isClosed = now.getTime() > endTs;

  const label = `${startDate.getDate()} ${MONTH_SHORT[startDate.getMonth()]} – ${endDate.getDate()} ${MONTH_SHORT[endDate.getMonth()]}`;

  return { startTs, endTs, label, isClosed };
}

/**
 * Generates an array of { year, month (0-based), label } for the last N months,
 * from oldest to newest.
 */
export function getLastNMonths(
  n: number,
  now: Date = new Date(),
): Array<{ year: number; month: number; label: string }> {
  const result: Array<{ year: number; month: number; label: string }> = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    result.push({
      year: d.getFullYear(),
      month: d.getMonth(),
      label: `${MONTH_SHORT[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`,
    });
  }
  return result;
}

/** Start timestamp of the current month minus N months (for range queries). */
export function getMonthsAgoStartTs(months: number, now: Date = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth() - months + 1, 1, 0, 0, 0, 0).getTime();
}

/** End timestamp of the current month. */
export function getCurrentMonthEndTs(now: Date = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
}
