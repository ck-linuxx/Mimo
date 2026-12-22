// @ts-ignore bun:test é fornecido pelo runtime do Bun sem @types/bun instalado
import { describe, expect, test } from 'bun:test';
import {
  classifyInvestment,
  groupByMonth,
  normalizeInvestment,
  receivedDividends,
  summarizePortfolio,
} from './investments';
import type { PluggyInvestmentDto } from 'services/pluggy/types';

const base = {
  isin: null,
  status: 'ACTIVE',
  itemId: 'i',
  currencyCode: 'BRL',
  value: null,
  amount: null,
  amountWithdrawal: null,
  lastMonthRate: null,
  lastTwelveMonthsRate: null,
  annualRate: null,
  issuer: null,
  institution: null,
  dueDate: null,
  purchaseDate: null,
  date: null,
  amountOriginal: null,
  amountProfit: null,
  quantity: null,
  balance: 0,
  code: null,
};
const dto = (o: Partial<PluggyInvestmentDto>): PluggyInvestmentDto =>
  ({ ...base, id: 'x', name: 'X', type: 'EQUITY', subtype: 'STOCK', ...o }) as PluggyInvestmentDto;

describe('investments utils', () => {
  test('classifica por type/subtype', () => {
    expect(classifyInvestment('EQUITY', 'REAL_ESTATE_FUND')).toBe('fii');
    expect(classifyInvestment('EQUITY', 'STOCK')).toBe('stock');
    expect(classifyInvestment('FIXED_INCOME', 'CDB')).toBe('fixed_income');
  });

  test('preço médio e lucro quando informados; null quando ausentes', () => {
    const a = normalizeInvestment(
      dto({ code: 'HGLG11', balance: 425.88, quantity: 3, amountOriginal: 400 })
    );
    expect(a.averagePrice).toBeCloseTo(133.333, 2);
    expect(a.profit).toBeCloseTo(25.88, 2);
    const b = normalizeInvestment(dto({ code: 'ITSA4', balance: 152.04, quantity: 12 }));
    expect(b.averagePrice).toBeNull();
    expect(b.profit).toBeNull();
    expect(b.ticker).toBe('ITSA4');
  });

  test('resumo ignora ativos sem lucro informado', () => {
    const list = [
      normalizeInvestment(
        dto({
          code: 'HGLG11',
          subtype: 'REAL_ESTATE_FUND',
          balance: 110,
          quantity: 1,
          amountOriginal: 100,
        })
      ),
      normalizeInvestment(dto({ code: 'ITSA4', balance: 90, quantity: 1 })),
    ];
    const s = summarizePortfolio(list);
    expect(s.total).toBe(200);
    expect(s.totalProfit).toBe(10);
    expect(s.totalProfitPercent).toBeCloseTo(10);
  });

  test('proventos futuros não contam e meses vazios aparecem', () => {
    const now = new Date(2026, 11, 19);
    const rec = receivedDividends(
      [
        {
          symbol: 'A',
          label: null,
          ratePerShare: 0.1,
          paymentDate: '2026-12-14T03:00:00.000Z',
          lastDatePrior: null,
        },
        {
          symbol: 'A',
          label: null,
          ratePerShare: 0.1,
          paymentDate: '2027-01-14T03:00:00.000Z',
          lastDatePrior: null,
        },
      ],
      10,
      now
    );
    expect(rec).toHaveLength(1);
    const months = groupByMonth(
      rec.map((r) => ({ date: r.dividend.paymentDate, amount: r.amount })),
      3,
      now
    );
    expect(months.map((m) => m.label)).toEqual(['Out', 'Nov', 'Dez']);
    expect(months[2].value).toBeCloseTo(1);
    expect(months[0].value).toBe(0);
  });
});
