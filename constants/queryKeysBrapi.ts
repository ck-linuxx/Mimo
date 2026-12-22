export const queryKeysBrapi = {
  all: ['brapi'] as const,
  quotes: (symbols: string[]) => [...queryKeysBrapi.all, 'quotes', symbols] as const,
  history: (symbol: string, range: string) =>
    [...queryKeysBrapi.all, 'history', symbol, range] as const,
  dividends: (symbol: string, kind: string, startDate: string) =>
    [...queryKeysBrapi.all, 'dividends', symbol, kind, startDate] as const,
};
