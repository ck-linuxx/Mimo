import { fetchItemInvestments, listItems } from './api';
import type { PluggyInvestmentDto } from './types';

/**
 * All ACTIVE investments across all user connections (items),
 * deduplicated by `id`.
 */
export async function listAllInvestments(): Promise<PluggyInvestmentDto[]> {
  const items = await listItems();
  const lists = await Promise.all(items.map((item) => fetchItemInvestments(item.id)));
  const seen = new Set<string>();
  const result: PluggyInvestmentDto[] = [];
  for (const inv of lists.flat()) {
    if (!inv?.id || seen.has(inv.id)) continue;
    if (inv.status && inv.status !== 'ACTIVE') continue;
    seen.add(inv.id);
    result.push(inv);
  }
  return result;
}
