import { formatCurrency } from 'utils/formatCurrency';

export const HIDDEN_MASK = '••••';

/** Applies the mask when "hide values" is enabled. */
export function mask(text: string, hidden: boolean): string {
  return hidden ? HIDDEN_MASK : text;
}

export function formatPercent(value: number | null | undefined, withSign = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const text = `${Math.abs(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
  if (!withSign) return value < 0 ? `-${text}` : text;
  return `${value >= 0 ? '+' : '-'}${text}`;
}

/** +R$ 10.00 / -R$ 10.00. */
export function formatSignedCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value >= 0 ? '+' : '-'}${formatCurrency(Math.abs(value))}`;
}

export function formatQuantity(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const text = value.toLocaleString('pt-BR', { maximumFractionDigits: 6 });
  return `${text} ${value === 1 ? 'cota' : 'cotas'}`;
}

export function formatDateBr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}
