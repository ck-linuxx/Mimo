export const queryKeysBrapi = {
  all: ['brapi'] as const,
  quotes: (symbols: string[]) => [...queryKeysBrapi.all, 'quotes', symbols] as const,
};
