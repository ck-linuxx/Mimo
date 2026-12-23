import { queryClient } from 'services/queryClient';
import { queryKeysPluggy } from 'constants/queryKeysPluggy';
import { getApiKey } from './auth';
import { getManualItemIds } from './credentials';
import { PLUGGY_ROUTES } from './routes';
import {
  PluggyError,
  type PluggyAccount,
  type PluggyCursorResponse,
  type PluggyInvestmentDto,
  type PluggyItem,
  type PluggyListResponse,
  type PluggyTransactionDto,
} from './types';

type Query = Record<string, string | number | undefined>;

function buildQuery(query?: Query): string {
  if (!query) return '';
  const parts = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/**
 * Authenticated GET. On 401, refreshes apiKey and retries ONCE.
 * Supports an absolute URL (e.g. from PLUGGY_ROUTES) or a relative path.
 */
async function get<T>(
  pathOrUrl: string,
  query?: Query,
  opts?: { silentAuthFail?: boolean }
): Promise<T> {
  const fullBase = pathOrUrl.startsWith('http')
    ? pathOrUrl
    : `${PLUGGY_ROUTES.BASE_URL}${pathOrUrl}`;
  const url = `${fullBase}${buildQuery(query)}`;

  if (!url.startsWith(`${PLUGGY_ROUTES.BASE_URL}/`)) {
    throw new PluggyError('unknown', 'URL de destino inválida para a API da Pluggy.');
  }

  const attempt = async (forceRefresh: boolean): Promise<Response> => {
    const apiKey = await getApiKey(forceRefresh);
    try {
      return await fetch(url, {
        headers: { Accept: 'application/json', 'X-API-KEY': apiKey },
      });
    } catch (err) {
      if (__DEV__) {
        console.warn(
          `[Pluggy API] Falha de rede ao acessar ${pathOrUrl}:`,
          err instanceof Error ? err.message : String(err)
        );
      }
      const detail = err instanceof Error ? ` (${err.message})` : '';
      throw new PluggyError('network', `Sem conexão com a Pluggy${detail}.`);
    }
  };

  let response = await attempt(false);
  if (response.status === 401 && !opts?.silentAuthFail) {
    response = await attempt(true);
  }

  if (response.status === 401 || response.status === 403) {
    if (__DEV__ && !opts?.silentAuthFail) {
      console.warn(`[Pluggy API] Credenciais recusadas em ${pathOrUrl}: HTTP ${response.status}`);
    }
    throw new PluggyError('auth', 'Credenciais da Pluggy recusadas.', response.status);
  }
  if (response.status === 429) {
    if (__DEV__) {
      console.warn(`[Pluggy API] Rate limit em ${pathOrUrl}: HTTP 429`);
    }
    throw new PluggyError('rate_limit', 'Limite de requisições da Pluggy atingido.', 429);
  }
  if (response.status === 404) {
    if (__DEV__) {
      console.warn(`[Pluggy API] Recurso não encontrado em ${pathOrUrl}: HTTP 404`);
    }
    throw new PluggyError('unknown', 'Recurso não encontrado na Pluggy.', 404);
  }
  if (!response.ok) {
    let errorBody = '';
    try {
      errorBody = await response.text();
      if (__DEV__) {
        console.warn(`[Pluggy API] Erro HTTP ${response.status} em ${pathOrUrl}:`, errorBody);
      }
    } catch {
      if (__DEV__) {
        console.warn(`[Pluggy API] Erro HTTP ${response.status} em ${pathOrUrl}`);
      }
    }
    throw new PluggyError(
      'server',
      `Erro da Pluggy (HTTP ${response.status}). ${errorBody}`.trim(),
      response.status
    );
  }
  return (await response.json()) as T;
}

export async function getItem(itemId: string): Promise<PluggyItem> {
  return queryClient.query({
    queryKey: queryKeysPluggy.item(itemId),
    queryFn: () => get<PluggyItem>(PLUGGY_ROUTES.item(itemId)),
  });
}

/**
 * Discovers items (connections) in the user's Pluggy account using queryClient cache.
 * 1) Ensures a valid apiKey first (if `/auth` fails with 401/network, aborts immediately).
 * 2) Attempts `GET /v2/items` (requires special Pluggy permission; returns 401/403 by default).
 * 3) If `GET /v2/items` fails or returns nothing, falls back to manually entered Item IDs.
 */
async function fetchItemsFromApi(): Promise<PluggyItem[]> {
  await getApiKey();

  const items: PluggyItem[] = [];
  const seenIds = new Set<string>();

  try {
    const data = await get<PluggyListResponse<PluggyItem>>(PLUGGY_ROUTES.ITEMS_V2, undefined, {
      silentAuthFail: true,
    });
    if (Array.isArray(data?.results)) {
      for (const item of data.results) {
        if (item?.id && !seenIds.has(item.id)) {
          seenIds.add(item.id);
          items.push(item);
        }
      }
    }
  } catch (e) {
    if (e instanceof PluggyError && (e.kind === 'network' || e.kind === 'rate_limit')) throw e;
  }

  const manualIds = (await getManualItemIds()).filter((id) => !seenIds.has(id));
  if (manualIds.length > 0) {
    const results = await Promise.all(
      manualIds.map(async (id) => {
        try {
          return await getItem(id);
        } catch (e) {
          if (__DEV__) {
            console.warn(
              `[Pluggy API] Erro ao buscar Item ID manual "${id}":`,
              e instanceof Error ? e.message : String(e)
            );
          }
          if (e instanceof PluggyError && (e.kind === 'network' || e.kind === 'auth')) throw e;
          return null;
        }
      })
    );

    for (const item of results) {
      if (item?.id && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        items.push(item);
      }
    }
  }

  return items;
}

export async function listItems(): Promise<PluggyItem[]> {
  return queryClient.query({
    queryKey: queryKeysPluggy.items(),
    queryFn: fetchItemsFromApi,
  });
}

export async function listAccounts(itemId: string): Promise<PluggyAccount[]> {
  return queryClient.query({
    queryKey: queryKeysPluggy.accounts(itemId),
    queryFn: async () => {
      const data = await get<PluggyListResponse<PluggyAccount>>(PLUGGY_ROUTES.ACCOUNTS, { itemId });
      return data?.results ?? [];
    },
  });
}

export interface ListTransactionsParams {
  accountId: string;
  /** yyyy-mm-dd. Cannot be combined with `createdAtFrom`. */
  dateFrom?: string;
  dateTo?: string;
  /** ISO date-time. Cannot be combined with `dateFrom`. */
  createdAtFrom?: string;
}

/**
 * Iterates through `GET /v2/transactions` (cursor pagination) and delivers each page.
 * The initial request goes through queryClient.query using its parameterized key.
 */
export async function fetchAllTransactions(
  params: ListTransactionsParams,
  onPage: (transactions: PluggyTransactionDto[]) => void | Promise<void>
): Promise<void> {
  if (params.dateFrom && params.createdAtFrom) {
    throw new PluggyError('unknown', 'dateFrom e createdAtFrom não podem ser usados juntos.');
  }

  const queryParams = {
    accountId: params.accountId,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    createdAtFrom: params.createdAtFrom,
  };

  let page = await queryClient.query({
    queryKey: queryKeysPluggy.transactions(queryParams),
    queryFn: () =>
      get<PluggyCursorResponse<PluggyTransactionDto>>(PLUGGY_ROUTES.TRANSACTIONS_V2, queryParams),
  });
  await onPage(page.results ?? []);

  const seen = new Set<string>();
  while (page.next && !seen.has(page.next)) {
    seen.add(page.next);
    page = await get<PluggyCursorResponse<PluggyTransactionDto>>(
      PLUGGY_ROUTES.transactionsV2Next(page.next)
    );
    await onPage(page.results ?? []);
  }
}

/**
 * Iterates through `GET /v2/investments?itemId=` (cursor pagination) and returns all investments for the item.
 * An item without the investments product (non-auth/network 4xx) returns an empty list.
 */
export async function fetchItemInvestments(itemId: string): Promise<PluggyInvestmentDto[]> {
  const all: PluggyInvestmentDto[] = [];
  try {
    let page = await queryClient.query({
      queryKey: queryKeysPluggy.investments(itemId),
      queryFn: () =>
        get<PluggyCursorResponse<PluggyInvestmentDto>>(PLUGGY_ROUTES.INVESTMENTS_V2, { itemId }),
    });
    all.push(...(page.results ?? []));

    const seen = new Set<string>();
    while (page.next && !seen.has(page.next)) {
      seen.add(page.next);
      page = await get<PluggyCursorResponse<PluggyInvestmentDto>>(
        PLUGGY_ROUTES.investmentsV2Next(page.next)
      );
      all.push(...(page.results ?? []));
    }
  } catch (e) {
    if (
      e instanceof PluggyError &&
      (e.kind === 'network' || e.kind === 'auth' || e.kind === 'rate_limit')
    ) {
      throw e;
    }
    if (__DEV__) console.warn(`[Pluggy API] Sem investimentos para o item ${itemId}.`);
  }
  return all;
}
