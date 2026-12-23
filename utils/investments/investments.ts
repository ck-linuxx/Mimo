import type { PluggyInvestmentDto } from 'services/pluggy/types';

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
  let ticker: string | null = null;
  if (cls !== 'fixed_income') {
    if (TICKER_RE.test(code)) {
      ticker = code;
    } else if (TICKER_RE.test(nameAsTicker)) {
      ticker = nameAsTicker;
    }
  }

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

const BDR_SUFFIX_RE = /(32|33|34|35|39)$/;

/** Builds the Investidor10 asset page URL for variable-income assets, or null if unsupported. */
export function buildInvestidor10Url(cls: InvestmentClass, ticker: string | null): string | null {
  if (!ticker) return null;
  const normalized = ticker.trim().toLowerCase();
  if (!normalized) return null;

  switch (cls) {
    case 'fii':
      return `https://investidor10.com.br/fiis/${normalized}/`;
    case 'etf':
      return `https://investidor10.com.br/etfs/${normalized}/`;
    case 'stock':
      return BDR_SUFFIX_RE.test(normalized)
        ? `https://investidor10.com.br/bdrs/${normalized}/`
        : `https://investidor10.com.br/acoes/${normalized}/`;
    default:
      return null;
  }
}
