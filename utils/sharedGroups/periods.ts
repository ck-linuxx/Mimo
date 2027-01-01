import type { SharedGroupMember, Transaction } from 'types';
import { getMonthRange } from 'utils/calendar';
import { isMemberActiveAt } from './members';

export interface CurrentMonthPeriod {
  year: number;
  month: number;
  monthStart: number;
  monthEnd: number;
}

/**
 * Formats a year and 0-indexed month into `'YYYY-MM'`.
 */
export function formatPeriodKey(year: number, month: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/**
 * Parses a `'YYYY-MM'` period key back into `{ year, month }` (0-indexed month).
 */
export function parsePeriodKey(periodKey: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(periodKey.trim());
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  if (Number.isNaN(year) || Number.isNaN(month) || month < 0 || month > 11) return null;
  return { year, month };
}

/**
 * Returns the current calendar year, 0-indexed month, and its start/end timestamps.
 */
export function getCurrentMonthPeriod(now: Date = new Date()): CurrentMonthPeriod {
  const year = now.getFullYear();
  const month = now.getMonth();
  const { start: monthStart, end: monthEnd } = getMonthRange(year, month);
  return { year, month, monthStart, monthEnd };
}

/**
 * Computes the inclusive start and end timestamps for a full calendar year.
 */
export function getYearDateRange(year: number): { start: number; end: number } {
  return {
    start: new Date(year, 0, 1, 0, 0, 0, 0).getTime(),
    end: new Date(year, 11, 31, 23, 59, 59, 999).getTime(),
  };
}

/**
 * Computes the minimum and maximum calendar years across valid group transactions,
 * respecting member `archivedAt` cutoffs and falling back to `fallbackYear`.
 */
export function getValidExportYearBounds(
  transactions: Pick<Transaction, 'date' | 'sharedMemberId'>[],
  memberMap: Map<string, SharedGroupMember>,
  fallbackYear: number
): { minYear: number; maxYear: number } {
  const validYears: number[] = [];
  for (const tx of transactions) {
    if (tx.sharedMemberId) {
      const member = memberMap.get(tx.sharedMemberId);
      if (!member || !isMemberActiveAt(member, tx.date)) continue;
    }
    validYears.push(new Date(tx.date).getFullYear());
  }
  if (validYears.length === 0) {
    return { minYear: fallbackYear, maxYear: fallbackYear };
  }
  return {
    minYear: Math.min(...validYears),
    maxYear: Math.max(...validYears),
  };
}
