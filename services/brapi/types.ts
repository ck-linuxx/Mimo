/** Fields per https://brapi.dev/openapi.json (StockQuoteSnapshot). All treated as nullable. */
export interface BrapiQuoteSnapshotDto {
  shortName?: string | null;
  longName?: string | null;
  currency?: string | null;
  regularMarketPrice?: number | null;
  regularMarketDayHigh?: number | null;
  regularMarketDayLow?: number | null;
  regularMarketChange?: number | null;
  regularMarketChangePercent?: number | null;
  regularMarketTime?: string | null;
  marketCap?: number | null;
  regularMarketVolume?: number | null;
  regularMarketPreviousClose?: number | null;
  regularMarketOpen?: number | null;
  fiftyTwoWeekLow?: number | null;
  fiftyTwoWeekHigh?: number | null;
  logourl?: string | null;
}

export interface BrapiQuoteSeriesDto {
  requestedSymbol?: string | null;
  symbol?: string | null;
  changed?: boolean | null;
  data?: BrapiQuoteSnapshotDto | null;
}

export interface BrapiQuoteResponseDto {
  results?: BrapiQuoteSeriesDto[] | null;
  requestedAt?: string | null;
  took?: number | null;
}

/** Normalized quote for app usage (numbers are always `number | null`). */
export interface BrapiQuote {
  /** Ticker sent in the request. */
  requestedSymbol: string;
  /** Effective ticker (differs if the asset was renamed). */
  symbol: string;
  name: string | null;
  currency: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  previousClose: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  logoUrl: string | null;
  quotedAt: string | null;
}

/** Price series point (adjusted close), date in ms. */
export interface BrapiHistoryPoint {
  date: number;
  close: number;
}

export type BrapiDividendKind = 'stock' | 'fii' | 'fund';

/** Dividend per share/unit. `paymentDate` in ISO format; may be null. */
export interface BrapiDividend {
  symbol: string;
  label: string | null;
  ratePerShare: number;
  paymentDate: string | null;
  lastDatePrior: string | null;
}

export type BrapiErrorKind =
  | 'network'
  | 'no_token'
  | 'forbidden'
  | 'not_found'
  | 'rate_limit'
  | 'server'
  | 'unknown';

export class BrapiError extends Error {
  kind: BrapiErrorKind;
  status?: number;
  /** Seconds reported in the Retry-After header (429). */
  retryAfterSeconds?: number;

  constructor(kind: BrapiErrorKind, message: string, status?: number, retryAfterSeconds?: number) {
    super(message);
    this.name = 'BrapiError';
    this.kind = kind;
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
