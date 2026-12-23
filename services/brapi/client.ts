import { BRAPI_ROUTES } from './routes';
import {
  BrapiError,
  type BrapiDividend,
  type BrapiDividendKind,
  type BrapiHistoryPoint,
  type BrapiQuote,
  type BrapiQuoteResponseDto,
  type BrapiQuoteSeriesDto,
} from './types';

/** Maximum tickers per call (depends on plan: Free 1, Startup 10, Pro 20, Business 100). */
export const BRAPI_DEFAULT_MAX_SYMBOLS = 10;
/** Only wait automatically for Retry-After if short; otherwise throw an error with the wait time. */
const MAX_AUTO_WAIT_SECONDS = 5;

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

async function readMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string };
    return body?.message ?? '';
  } catch {
    return '';
  }
}

async function throwForStatus(response: Response): Promise<never> {
  const apiMessage = await readMessage(response);
  const { status } = response;
  if (status === 401) {
    throw new BrapiError('no_token', apiMessage || 'Token da brapi ausente ou inválido.', status);
  }
  if (status === 403) {
    throw new BrapiError(
      'forbidden',
      apiMessage || 'Seu plano da brapi não inclui este dado.',
      status
    );
  }
  if (status === 404) {
    throw new BrapiError('not_found', apiMessage || 'Nenhum ativo encontrado.', status);
  }
  if (status === 429) {
    const retryAfter = parseRetryAfter(response.headers.get('Retry-After'));
    throw new BrapiError(
      'rate_limit',
      apiMessage || 'Limite de requisições da brapi excedido.',
      status,
      retryAfter
    );
  }
  throw new BrapiError(
    status >= 500 ? 'server' : 'unknown',
    apiMessage || `Erro da brapi (HTTP ${status}).`,
    status
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function request(url: string, token?: string | null, canRetry = true): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(url, { headers });
  } catch {
    throw new BrapiError('network', 'Falha de rede ao acessar a brapi.');
  }
  if (response.ok) return response;

  if (response.status === 429 && canRetry) {
    const wait = parseRetryAfter(response.headers.get('Retry-After'));
    if (wait !== undefined && wait <= MAX_AUTO_WAIT_SECONDS) {
      await sleep(wait * 1000);
      return request(url, token, false);
    }
  }
  return throwForStatus(response);
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function normalize(item: BrapiQuoteSeriesDto): BrapiQuote | null {
  const symbol = str(item.symbol) ?? str(item.requestedSymbol);
  if (!symbol) return null;
  const d = item.data ?? {};
  return {
    requestedSymbol: str(item.requestedSymbol) ?? symbol,
    symbol,
    name: str(d.longName) ?? str(d.shortName),
    currency: str(d.currency),
    price: num(d.regularMarketPrice),
    change: num(d.regularMarketChange),
    changePercent: num(d.regularMarketChangePercent),
    previousClose: num(d.regularMarketPreviousClose),
    dayHigh: num(d.regularMarketDayHigh),
    dayLow: num(d.regularMarketDayLow),
    volume: num(d.regularMarketVolume),
    fiftyTwoWeekHigh: num(d.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: num(d.fiftyTwoWeekLow),
    logoUrl: str(d.logourl),
    quotedAt: str(d.regularMarketTime),
  };
}

export interface FetchQuotesOptions {
  token?: string | null;
  /** Tickers per call. Default: BRAPI_DEFAULT_MAX_SYMBOLS. */
  maxSymbolsPerCall?: number;
}

/**
 * GET /api/v2/stocks/quote?symbols=A,B,C
 * Multiple tickers per call (batched according to plan). Non-existent tickers are omitted
 * from the result; if NONE exist, brapi responds with 404 → `BrapiError('not_found')`.
 */
export async function fetchQuotes(
  symbols: string[],
  options: FetchQuotesOptions = {}
): Promise<BrapiQuote[]> {
  const unique = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)));
  if (unique.length === 0) return [];

  const size = Math.max(1, options.maxSymbolsPerCall ?? BRAPI_DEFAULT_MAX_SYMBOLS);
  const batches: string[][] = [];
  for (let i = 0; i < unique.length; i += size) batches.push(unique.slice(i, i + size));

  const quotes: BrapiQuote[] = [];
  for (const batch of batches) {
    const url = `${BRAPI_ROUTES.STOCKS_QUOTE}?symbols=${encodeURIComponent(batch.join(','))}`;
    try {
      const response = await request(url, options.token);
      const body = (await response.json()) as BrapiQuoteResponseDto;
      for (const item of body?.results ?? []) {
        const quote = item ? normalize(item) : null;
        if (quote) quotes.push(quote);
      }
    } catch (e) {
      if (e instanceof BrapiError && e.kind === 'not_found' && batches.length > 1) continue;
      throw e;
    }
  }
  if (quotes.length === 0) throw new BrapiError('not_found', 'Nenhum ativo encontrado.', 404);
  return quotes;
}

interface HistoricalResponseDto {
  results?: {
    data?: {
      historicalDataPrice?: {
        date?: number | null;
        close?: number | null;
        adjustedClose?: number | null;
      }[];
    } | null;
  }[];
}

export interface FetchHistoryOptions {
  token?: string | null;
  /** Free plan: maximum 3 months. */
  range?: string;
  interval?: string;
}

/** GET /api/v2/stocks/historical — series in chronological order (oldest → newest). */
export async function fetchHistory(
  symbol: string,
  options: FetchHistoryOptions = {}
): Promise<BrapiHistoryPoint[]> {
  const params = new URLSearchParams({
    symbols: symbol.trim().toUpperCase(),
    range: options.range ?? '3mo',
    interval: options.interval ?? '1wk',
    sortOrder: 'asc',
  });
  const response = await request(`${BRAPI_ROUTES.STOCKS_HISTORICAL}?${params}`, options.token);
  const body = (await response.json()) as HistoricalResponseDto;
  const rows = body?.results?.[0]?.data?.historicalDataPrice ?? [];
  const points: BrapiHistoryPoint[] = [];
  for (const row of rows) {
    const close = num(row?.adjustedClose) ?? num(row?.close);
    const date = num(row?.date);
    if (close !== null && date !== null) points.push({ date: date * 1000, close });
  }
  return points.sort((a, b) => a.date - b.date);
}

interface DividendRowDto {
  symbol?: string | null;
  label?: string | null;
  rate?: number | null;
  rawRate?: number | null;
  paymentDate?: string | null;
  lastDatePrior?: string | null;
}

interface DividendsResponseDto {
  results?: { data?: { cashDividends?: DividendRowDto[] } | null }[];
  dividends?: DividendRowDto[];
}

export interface FetchDividendsOptions {
  token?: string | null;
  /** yyyy-mm-dd; filters by payment date. */
  startDate?: string;
  endDate?: string;
}

/**
 * Dividends per share. `kind`: stocks → /stocks/dividends; FIIs → /fii/dividends;
 * other funds → /funds/dividends (FIIs/funds require Pro plan → 403).
 * FII amortizations are discarded (they return capital, not income).
 */
export async function fetchDividends(
  symbol: string,
  kind: BrapiDividendKind,
  options: FetchDividendsOptions = {}
): Promise<BrapiDividend[]> {
  const ticker = symbol.trim().toUpperCase();
  const params = new URLSearchParams({ symbols: ticker });
  if (options.startDate) params.set('startDate', options.startDate);
  if (options.endDate) params.set('endDate', options.endDate);
  const DIVIDEND_ROUTES: Record<BrapiDividendKind, string> = {
    stock: BRAPI_ROUTES.STOCKS_DIVIDENDS,
    fii: BRAPI_ROUTES.FII_DIVIDENDS,
    fund: BRAPI_ROUTES.FUNDS_DIVIDENDS,
  };
  const base = DIVIDEND_ROUTES[kind];

  const response = await request(`${base}?${params}`, options.token);
  const body = (await response.json()) as DividendsResponseDto;
  const rows: DividendRowDto[] =
    kind === 'stock' ? (body?.results?.[0]?.data?.cashDividends ?? []) : (body?.dividends ?? []);

  const result: BrapiDividend[] = [];
  for (const row of rows) {
    const rate = num(row?.rawRate) ?? num(row?.rate);
    if (rate === null || rate <= 0) continue;
    const label = str(row?.label);
    if (label && label.toUpperCase().startsWith('AMORTIZ')) continue;
    result.push({
      symbol: str(row?.symbol) ?? ticker,
      label,
      ratePerShare: rate,
      paymentDate: str(row?.paymentDate),
      lastDatePrior: str(row?.lastDatePrior),
    });
  }
  return result.sort((a, b) => (b.paymentDate ?? '').localeCompare(a.paymentDate ?? ''));
}
