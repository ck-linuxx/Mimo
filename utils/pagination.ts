/**
 * Clamps a 0-based page index and returns the slice for the current page.
 */
export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): { items: T[]; safePage: number; totalPages: number } {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const start = safePage * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    safePage,
    totalPages,
  };
}
