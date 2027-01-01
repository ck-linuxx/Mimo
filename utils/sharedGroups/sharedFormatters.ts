import { formatCurrency } from 'utils/formatCurrency';

/**
 * Formats the owner's monthly quota with an explicit sign (`+` when negative/credit, `-` when expense).
 */
export function formatOwnerQuotaSigned(ownerQuotaAmount: number): {
  text: string;
  isCredit: boolean;
} {
  const isCredit = ownerQuotaAmount < 0;
  const text = isCredit
    ? `+${formatCurrency(Math.abs(ownerQuotaAmount))}`
    : `-${formatCurrency(ownerQuotaAmount)}`;
  return { text, isCredit };
}

/**
 * Formats an active member count label in Portuguese.
 */
export function formatMemberCount(
  count: number,
  variant: 'active' | 'short' = 'active'
): string {
  if (variant === 'short') {
    return `${count} ${count === 1 ? 'pessoa' : 'pessoas'}`;
  }
  return `${count} ${count === 1 ? 'pessoa ativa' : 'pessoas ativas'}`;
}

/**
 * Formats a percentage number for display (e.g. `50%` or `33,33%`).
 */
export function formatPercentageLabel(pct: number): string {
  return Number.isInteger(pct)
    ? `${pct.toFixed(0)}%`
    : `${pct.toFixed(2).replace('.', ',')}%`;
}
