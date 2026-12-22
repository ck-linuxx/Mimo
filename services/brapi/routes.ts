const BRAPI_BASE_URL = 'https://brapi.dev';

export const BRAPI_ROUTES = {
  BASE_URL: BRAPI_BASE_URL,
  /** GET /api/v2/stocks/quote?symbols=PETR4,VALE3 — stocks, FIIs, BDRs, ETFs, and units. */
  STOCKS_QUOTE: `${BRAPI_BASE_URL}/api/v2/stocks/quote`,
  /** GET /api/v2/stocks/historical?symbols=X&range=3mo&interval=1wk — stocks, FIIs, ETFs. */
  STOCKS_HISTORICAL: `${BRAPI_BASE_URL}/api/v2/stocks/historical`,
  /** Stock dividends and interest on equity (JCP). */
  STOCKS_DIVIDENDS: `${BRAPI_BASE_URL}/api/v2/stocks/dividends`,
  /** FII distributions (Pro plan; without a token, only MXRF11 and HGLG11). */
  FII_DIVIDENDS: `${BRAPI_BASE_URL}/api/v2/fii/dividends`,
  /** Distributions for ETFs, FIAGRO, FI-Infra, etc. (Pro plan; FII returns 400). */
  FUNDS_DIVIDENDS: `${BRAPI_BASE_URL}/api/v2/funds/dividends`,
} as const;
