import type { PluggyInvestmentDto } from 'services/pluggy/types';
import type { BrapiDividend, BrapiDividendKind, BrapiHistoryPoint } from 'services/brapi/types';

export type InvestmentClass = 'fixed_income' | 'fii' | 'stock' | 'etf' | 'fund' | 'other';
export type InvestmentCategory = 'renda-fixa' | 'variavel';

export const CLASS_LABEL: Record<InvestmentClass, string> = {
  fixed_income: 'Renda Fixa',
  fii: 'FIIs',
  stock: 'Ações',
  etf: 'ETFs',
  fund: 'Fundos',
  other: 'Outros',
};

export const CLASS_SUBTITLE: Record<InvestmentClass, string> = {
  fixed_income: 'Renda Fixa',
  fii: 'Fundo Imobiliário',
  stock: 'Ação',
  etf: 'ETF',
  fund: 'Fundo',
  other: 'Investimento',
};

export const CLASS_ICON: Record<InvestmentClass, string> = {
  fixed_income: 'attach_money',
  fii: 'apartment',
  stock: 'trending_up',
  etf: 'public',
  fund: 'pie_chart',
  other: 'layers',
};

export function classifyInvestment(type: string | null, subtype: string | null): InvestmentClass {
  const t = (type ?? '').toUpperCase();
  const s = (subtype ?? '').toUpperCase();
  if (t === 'FIXED_INCOME') return 'fixed_income';
  if (s === 'REAL_ESTATE_FUND') return 'fii';
  if (s === 'ETF' || t === 'ETF') return 'etf';
  if (s === 'STOCK' || s === 'BDR') return 'stock';
  if (t === 'MUTUAL_FUND') return 'fund';
  if (t === 'EQUITY') return 'stock';
  return 'other';
}

export function categoryOf(cls: InvestmentClass): InvestmentCategory {
  return cls === 'fixed_income' ? 'renda-fixa' : 'variavel';
}

const TICKER_RE = /^[A-Z]{4}\d{1,2}[A-Z]?$/;

export interface Investment {
  id: string;
  /** Ticker when it exists and is valid on B3. */
  ticker: string | null;
  title: string;
  issuer: string | null;
  cls: InvestmentClass;
  category: InvestmentCategory;
  balance: number;
  quantity: number | null;
  /** Price per share/unit reported by Pluggy. */
  unitPrice: number | null;
  /** Average price = invested amount ÷ quantity (null if not reported by Pluggy). */
  averagePrice: number | null;
  invested: number | null;
  profit: number | null;
  /** Percentage over the invested amount. */
  profitPercent: number | null;
}

function finite(n: number | null | undefined): number | null {
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

export function normalizeInvestment(dto: PluggyInvestmentDto): Investment {
  const cls = classifyInvestment(dto.type, dto.subtype);
  const code = dto.code?.trim().toUpperCase() ?? '';
  const nameAsTicker = dto.name?.trim().toUpperCase() ?? '';
  const ticker =
    cls !== 'fixed_income'
      ? TICKER_RE.test(code)
        ? code
        : TICKER_RE.test(nameAsTicker)
          ? nameAsTicker
          : null
      : null;

  const balance = finite(dto.balance) ?? finite(dto.amount) ?? 0;
  const quantity = finite(dto.quantity);
  const invested = finite(dto.amountOriginal);
  const explicitProfit = finite(dto.amountProfit);
  const profit = explicitProfit ?? (invested !== null ? balance - invested : null);

  return {
    id: dto.id,
    ticker,
    title: ticker ?? dto.name?.trim() ?? dto.code?.trim() ?? 'Investimento',
    issuer: dto.issuer?.trim() || dto.institution?.name?.trim() || null,
    cls,
    category: categoryOf(cls),
    balance,
    quantity,
    unitPrice: finite(dto.value),
    averagePrice: invested !== null && quantity && quantity > 0 ? invested / quantity : null,
    invested,
    profit,
    profitPercent:
      profit !== null && invested !== null && invested > 0 ? (profit / invested) * 100 : null,
  };
}

export interface AllocationSlice {
  cls: InvestmentClass;
  label: string;
  value: number;
  percent: number;
}

export interface PortfolioSummary {
  total: number;
  /** Total profit summed only from assets that report cost/profit (null if none report it). */
  totalProfit: number | null;
  totalProfitPercent: number | null;
  allocation: AllocationSlice[];
  /** Allocation grouped into Fixed Income vs. Variable Income (summary bar). */
  byCategory: { category: InvestmentCategory; label: string; value: number; percent: number }[];
}

export function summarizePortfolio(investments: Investment[]): PortfolioSummary {
  const total = investments.reduce((acc, i) => acc + i.balance, 0);

  const byClass = new Map<InvestmentClass, number>();
  for (const i of investments) byClass.set(i.cls, (byClass.get(i.cls) ?? 0) + i.balance);
  const allocation: AllocationSlice[] = Array.from(byClass.entries())
    .map(([cls, value]) => ({
      cls,
      label: CLASS_LABEL[cls],
      value,
      percent: total > 0 ? (value / total) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const fixed = investments
    .filter((i) => i.category === 'renda-fixa')
    .reduce((a, i) => a + i.balance, 0);
  const variable = total - fixed;
  const byCategory = [
    { category: 'renda-fixa' as const, label: 'Renda Fixa', value: fixed },
    { category: 'variavel' as const, label: 'Renda Variável', value: variable },
  ]
    .filter((c) => c.value > 0)
    .map((c) => ({ ...c, percent: total > 0 ? (c.value / total) * 100 : 0 }));

  const withProfit = investments.filter((i) => i.profit !== null && i.invested !== null);
  const totalProfit = withProfit.length
    ? withProfit.reduce((a, i) => a + (i.profit ?? 0), 0)
    : null;
  const totalInvested = withProfit.reduce((a, i) => a + (i.invested ?? 0), 0);

  return {
    total,
    totalProfit,
    totalProfitPercent:
      totalProfit !== null && totalInvested > 0 ? (totalProfit / totalInvested) * 100 : null,
    allocation,
    byCategory,
  };
}

export function topPositions(investments: Investment[], limit = 5) {
  const total = investments.reduce((a, i) => a + i.balance, 0);
  return [...investments]
    .sort((a, b) => b.balance - a.balance)
    .slice(0, limit)
    .map((i) => ({ investment: i, percent: total > 0 ? (i.balance / total) * 100 : 0 }));
}

/** brapi dividends endpoint type based on the asset class (null = no data). */
export function dividendKindOf(cls: InvestmentClass): BrapiDividendKind | null {
  if (cls === 'stock') return 'stock';
  if (cls === 'fii') return 'fii';
  if (cls === 'etf') return 'fund';
  return null;
}

/** YYYY-MM-DD from `months` months ago (starting from `now`). */
export function monthsAgoIso(months: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
  return d.toISOString().slice(0, 10);
}

export interface ReceivedDividend {
  dividend: BrapiDividend;
  /** Estimated received amount = dividend per share × current shares. */
  amount: number;
}

/** Already paid dividends (paymentDate ≤ today) × share quantity. */
export function receivedDividends(
  dividends: BrapiDividend[],
  quantity: number | null,
  now = new Date()
): ReceivedDividend[] {
  if (!quantity || quantity <= 0) return [];
  const limit = now.getTime();
  return dividends
    .filter((d) => d.paymentDate && new Date(d.paymentDate).getTime() <= limit)
    .map((d) => ({ dividend: d, amount: d.ratePerShare * quantity }));
}

const MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export interface MonthTotal {
  key: string;
  label: string;
  value: number;
}

/** Monthly sum (the last `months` months ending on the month of `now`), including empty months. */
export function groupByMonth(
  items: { date: string | null; amount: number }[],
  months: number,
  now = new Date()
): MonthTotal[] {
  const buckets: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: MONTHS_PT[d.getMonth()],
      value: 0,
    });
  }
  for (const item of items) {
    if (!item.date) continue;
    const d = new Date(item.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = buckets.find((b) => b.key === key);
    if (bucket) bucket.value += item.amount;
  }
  return buckets;
}

/** Percentage change between the first and last point of the series (null if < 2 points). */
export function seriesChangePercent(points: { value: number }[]): number | null {
  if (points.length < 2 || points[0].value <= 0) return null;
  return ((points[points.length - 1].value - points[0].value) / points[0].value) * 100;
}

/** Dividend yield (%) = sum of dividends per share ÷ current quote. */
export function dividendYieldPercent(
  dividends: BrapiDividend[],
  price: number | null
): number | null {
  if (!price || price <= 0 || dividends.length === 0) return null;
  const sum = dividends.reduce((a, d) => a + d.ratePerShare, 0);
  return (sum / price) * 100;
}

/**
 * Estimated net worth evolution: for each date in the weekly series, sums
 * `close × current quantity` of assets with history, plus the constant balance of the others.
 * The last point is replaced by the actual net worth.
 */
export function estimateEvolution(
  histories: { investment: Investment; points: BrapiHistoryPoint[] }[],
  allInvestments: Investment[],
  realTotal: number
): { date: number; value: number }[] {
  const withHistory = histories.filter(
    (h) => h.points.length > 0 && (h.investment.quantity ?? 0) > 0
  );
  if (withHistory.length === 0) return [];
  const coveredIds = new Set(withHistory.map((h) => h.investment.id));
  const constant = allInvestments
    .filter((i) => !coveredIds.has(i.id))
    .reduce((a, i) => a + i.balance, 0);

  const dates = Array.from(new Set(withHistory.flatMap((h) => h.points.map((p) => p.date)))).sort(
    (a, b) => a - b
  );

  const series = dates.map((date) => {
    let sum = constant;
    for (const h of withHistory) {
      let close: number | null = null;
      for (const p of h.points) {
        if (p.date <= date) close = p.close;
        else break;
      }
      close ??= h.points[0].close;
      sum += close * (h.investment.quantity ?? 0);
    }
    return { date, value: sum };
  });
  if (series.length > 0)
    series[series.length - 1] = { ...series[series.length - 1], value: realTotal };
  return series;
}
