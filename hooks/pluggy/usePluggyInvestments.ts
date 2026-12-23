import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { hasCredentials } from 'services/pluggy/credentials';
import { listAllInvestments } from 'services/pluggy/investments';
import { PluggyError } from 'services/pluggy/types';
import { queryKeysPluggy } from 'constants/queryKeysPluggy';
import {
  normalizeInvestment,
  summarizePortfolio,
  type Investment,
  type PortfolioSummary,
} from 'utils/investments/investments';

interface Result {
  configured: boolean;
  investments: Investment[];
}

/** Portfolio fetched from Pluggy (read-only). Without credentials → `configured: false`. */
export function usePluggyInvestments() {
  const query = useQuery<Result>({
    queryKey: queryKeysPluggy.investments(),
    queryFn: async () => {
      if (!(await hasCredentials())) return { configured: false, investments: [] };
      const dtos = await listAllInvestments();
      return { configured: true, investments: dtos.map(normalizeInvestment) };
    },
    staleTime: 1000 * 60 * 5,
  });

  const investments = useMemo(() => query.data?.investments ?? [], [query.data]);
  const summary: PortfolioSummary = useMemo(() => summarizePortfolio(investments), [investments]);

  return {
    investments,
    summary,
    configured: query.data?.configured ?? true,
    loading: query.isLoading,
    refreshing: query.isRefetching,
    error: query.error instanceof PluggyError || query.error instanceof Error ? query.error : null,
    refetch: query.refetch,
  };
}

/** Finds a cached/queried portfolio investment by id. */
export function useInvestmentById(id: string | undefined) {
  const { investments, loading, ...rest } = usePluggyInvestments();
  const investment = useMemo(() => investments.find((i) => i.id === id) ?? null, [investments, id]);
  return { investment, loading, ...rest };
}
