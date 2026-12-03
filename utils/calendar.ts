import { TransactionStatusEnum, TransactionTypeEnum } from 'types';
import type { TransactionWithCategory } from 'types';

export const WEEKDAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export function toDayKey(ts: number | Date): string {
  const d = typeof ts === 'number' ? new Date(ts) : ts;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function makeDayKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function buildMonthGrid(year: number, month: number): (number | null)[][] {
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export interface DayEventsSummary {
  totalSpent: number;
  items: TransactionWithCategory[];
}

export function groupTransactionsByDay(
  txs: TransactionWithCategory[]
): Map<string, DayEventsSummary> {
  const map = new Map<string, DayEventsSummary>();
  for (const tx of txs) {
    if (tx.status === TransactionStatusEnum.Cancelled) continue;
    const key = toDayKey(tx.date);
    let entry = map.get(key);
    if (!entry) {
      entry = { totalSpent: 0, items: [] };
      map.set(key, entry);
    }
    entry.items.push(tx);
    if (tx.type === TransactionTypeEnum.Expense) entry.totalSpent += tx.amount;
  }
  return map;
}

export interface TopSpendingDay {
  dayKey: string;
  totalSpent: number;
}

export function getTopSpendingDays(
  byDay: Map<string, DayEventsSummary>,
  limit = 3
): TopSpendingDay[] {
  return Array.from(byDay.entries())
    .filter(([, v]) => v.totalSpent > 0)
    .map(([dayKey, v]) => ({ dayKey, totalSpent: v.totalSpent }))
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, limit);
}
