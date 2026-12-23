import { fetchDividends, fetchHistory, fetchQuotes } from '../services/brapi/client';

const [mode = 'quote', ...rest] = process.argv.slice(2);
const symbols: string[] = rest.length ? rest : ['PETR4', 'VALE3'];
const token = process.env.BRAPI_TOKEN;

async function run() {
  if (mode === 'history') {
    return Promise.all(symbols.map(async (s) => ({ s, points: await fetchHistory(s, { token }) })));
  }
  if (mode === 'dividends') {
    const start = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    return Promise.all(
      symbols.map(async (s) => ({
        s,
        items: await fetchDividends(s, 'stock', { token, startDate: start }),
      }))
    );
  }
  return fetchQuotes(symbols, { token });
}

run()
  .then((r) => console.log(JSON.stringify(r, null, 2).slice(0, 2500)))
  .catch((e) => {
    console.error(e.name, e.kind, e.status, e.message, e.retryAfterSeconds ?? '');
    process.exit(1);
  });
