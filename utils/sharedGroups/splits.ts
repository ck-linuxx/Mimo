import type { SharedGroupMember, SplitHistoryEntry } from 'types';
import { isMemberActiveAt } from './members';

/**
 * Rounds a monetary or percentage value to 2 decimal places avoiding floating-point drift.
 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Distributes 100.00% equally across the given member IDs, assigning residual cents to `ownerId`.
 */
export function computeEqualPercentages(
  memberIds: string[],
  ownerId?: string
): Record<string, number> {
  const count = memberIds.length;
  if (count === 0) return {};
  const baseBasisPoints = Math.floor(10000 / count);
  const remainder = 10000 - baseBasisPoints * count;
  const residualTarget = ownerId && memberIds.includes(ownerId) ? ownerId : memberIds[0];

  const result: Record<string, number> = {};
  for (const id of memberIds) {
    const bp = baseBasisPoints + (id === residualTarget ? remainder : 0);
    result[id] = bp / 100;
  }
  return result;
}

/**
 * Parses `splitHistoryJson` safely and sorts snapshots ascending by `effectiveFrom`.
 */
export function parseSplitHistory(rawJson: string | null | undefined): SplitHistoryEntry[] {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: SplitHistoryEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        'effectiveFrom' in item &&
        'splits' in item &&
        typeof (item as { effectiveFrom: unknown }).effectiveFrom === 'number' &&
        typeof (item as { splits: unknown }).splits === 'object' &&
        (item as { splits: unknown }).splits !== null
      ) {
        valid.push({
          effectiveFrom: (item as { effectiveFrom: number }).effectiveFrom,
          splits: (item as { splits: Record<string, number> }).splits,
        });
      }
    }
    return valid.sort((a, b) => a.effectiveFrom - b.effectiveFrom);
  } catch {
    return [];
  }
}

/**
 * Appends or updates a percentage split snapshot in the JSON history.
 * When `replaceUntil` is provided, existing entries within `[effectiveFrom, replaceUntil]`
 * are replaced so adjusting splits for a period cleanly updates that period without leaving
 * stale intra-period snapshots.
 */
export function appendSplitHistory(
  existingJson: string | null | undefined,
  splits: Record<string, number>,
  effectiveFrom: number = Date.now(),
  replaceUntil?: number
): string {
  const upperBound = replaceUntil ?? effectiveFrom;
  const history = parseSplitHistory(existingJson).filter(
    (entry) => entry.effectiveFrom < effectiveFrom || entry.effectiveFrom > upperBound
  );
  history.push({ effectiveFrom, splits });
  history.sort((a, b) => a.effectiveFrom - b.effectiveFrom);
  return JSON.stringify(history);
}

/**
 * Resolves the normalized percentage splits (summing to 100) effective at `dateTs`
 * among members active at that timestamp, preserving retroactive history.
 */
export function getSplitsAtDate(
  history: SplitHistoryEntry[],
  members: SharedGroupMember[],
  dateTs: number
): Record<string, number> {
  const activeMembers = members.filter((m) => isMemberActiveAt(m, dateTs));
  if (activeMembers.length === 0) return {};

  const owner = activeMembers.find((m) => m.isOwner);

  let chosenEntry: SplitHistoryEntry | null = null;
  for (const entry of history) {
    if (entry.effectiveFrom <= dateTs) {
      chosenEntry = entry;
    } else {
      break;
    }
  }
  if (!chosenEntry && history.length > 0) {
    chosenEntry = history[0];
  }

  if (!chosenEntry) {
    const rawSum = activeMembers.reduce((acc, m) => acc + Math.max(0, m.percentage), 0);
    if (rawSum > 0) {
      const normalized: Record<string, number> = {};
      for (const m of activeMembers) {
        normalized[m.id] = (Math.max(0, m.percentage) / rawSum) * 100;
      }
      return normalized;
    }
    return computeEqualPercentages(
      activeMembers.map((m) => m.id),
      owner?.id
    );
  }

  let activeWeightSum = 0;
  for (const m of activeMembers) {
    const pct = chosenEntry.splits[m.id];
    if (typeof pct === 'number' && pct > 0) {
      activeWeightSum += pct;
    }
  }

  if (activeWeightSum <= 0) {
    return computeEqualPercentages(
      activeMembers.map((m) => m.id),
      owner?.id
    );
  }

  const normalized: Record<string, number> = {};
  for (const m of activeMembers) {
    const pct = chosenEntry.splits[m.id];
    normalized[m.id] = typeof pct === 'number' && pct > 0 ? (pct / activeWeightSum) * 100 : 0;
  }
  return normalized;
}
