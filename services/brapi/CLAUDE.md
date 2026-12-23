# services/brapi/ — Dados de Mercado (brapi.dev)

| Arquivo | Responsabilidade |
|---|---|
| `routes.ts` | URLs v2 (`/api/v2/stocks/quote`, `/stocks/historical`, `/stocks/dividends`, `/fii/dividends`, `/funds/dividends`) |
| `types.ts` | DTOs, `BrapiQuote`, `BrapiHistoryPoint`, `BrapiDividend` e `BrapiError` (`no_token`/`forbidden`/`not_found`/`rate_limit`/`network`/`server`) |
| `client.ts` | Cliente HTTP puro (sem RN): `fetchQuotes`, `fetchHistory` (3M), `fetchDividends`, `Authorization: Bearer`, tratamento 401/403/404/429 (`Retry-After`) |
| `credentials.ts` | Token no `expo-secure-store` (`brapi.token`) — nunca no código/SQLite/backup |
| `api.ts` | `getQuotes`, `getHistory`, `getDividends` com cache via `queryClient.query` (15 min cotações, 24 h histórico/proventos; `BRAPI_PLAN_MAX_SYMBOLS = 1`) |

Teste CLI: `BRAPI_TOKEN=... bun run scripts/brapi-smoke-test.ts [quote|history|dividends] PETR4 VALE3` (sem token só PETR4/MGLU3/VALE3/ITUB4).
