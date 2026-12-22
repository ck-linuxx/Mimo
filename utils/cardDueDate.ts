/**
 * Computes the credit card bill due date from the purchase date
 * and the card's closing day.
 *
 * Rules:
 * - `purchaseDate.getDate() < closingDay` → dueDate = closingDay of the same month
 * - `purchaseDate.getDate() >= closingDay` → dueDate = closingDay of the next month
 * - Day overflow (e.g., closingDay=31 in February) → uses the last day of the target month
 * - `closingDay` null/undefined → dueDate = purchaseDate.getTime() (no card)
 *
 * @param purchaseDate - Actual purchase date
 * @param closingDay - Statement closing day (1–31), or null/undefined
 * @returns Timestamp in milliseconds of the start of the due date
 */
export function computeCardDueDate(
  purchaseDate: Date,
  closingDay: number | null | undefined,
): number {
  if (closingDay == null) {
    return purchaseDate.getTime();
  }

  const purchaseDay = purchaseDate.getDate();

  let targetYear = purchaseDate.getFullYear();
  let targetMonth = purchaseDate.getMonth();

  if (purchaseDay >= closingDay) {
    targetMonth += 1;
    if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }
  }

  const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const effectiveDay = Math.min(closingDay, daysInTargetMonth);

  return new Date(targetYear, targetMonth, effectiveDay, 0, 0, 0, 0).getTime();
}
