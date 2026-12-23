import { fetchItemInvestments, listItems } from './api';
import type { PluggyInvestmentDto } from './types';

/**
 * All ACTIVE investments across all user connections (items),
 * deduplicated by `id`.
 */
export async function listAllInvestments(): Promise<PluggyInvestmentDto[]> {
  const items = await listItems();
  const settled = await Promise.allSettled(items.map((item) => fetchItemInvestments(item.id)));
  const fulfilled = settled.filter(
    (r): r is PromiseFulfilledResult<PluggyInvestmentDto[]> => r.status === 'fulfilled'
  );
  if (items.length > 0 && fulfilled.length === 0) {
    const first = settled[0] as PromiseRejectedResult;
    throw first.reason;
  }
  const seen = new Set<string>();
  const result: PluggyInvestmentDto[] = [];
  for (const inv of fulfilled.flatMap((r) => r.value)) {
    if (!inv?.id || seen.has(inv.id)) continue;
    if (inv.status && inv.status !== 'ACTIVE') continue;
    seen.add(inv.id);
    result.push(inv);
  }
  return result;
}
