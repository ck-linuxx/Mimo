/** A single release entry of the app changelog. */
export interface ChangelogEntry {
  /** App version (SemVer), must match `package.json` and `app.json`. */
  version: string;
  /** Release date in `YYYY-MM-DD` format. */
  date: string;
  /** Short summary of what was implemented in this release. */
  message: string;
}

/** All app releases, newest first. Only the first entry is shown in the UI. */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.4.0',
    date: '2027-01-01',
    message:
      'Agora você pode criar grupos de despesas compartilhadas, ajustar a divisão por pessoa, acompanhar quem deve pagar ou receber no mês, vincular a uma recorrência e exportar o rateio em Excel.',
  },
  {
    version: '1.3.0',
    date: '2026-12-23',
    message:
      'Agora você pode vincular várias transações do banco a um mesmo lançamento, filtrar por mês com paginação ao vincular e conferir o resumo das transações vinculadas nos detalhes.',
  },
  {
    version: '1.2.0',
    date: '2026-12-21',
    message:
      'Agora você pode acompanhar seus investimentos no app: veja quanto você tem investido, como está dividido, os rendimentos e os proventos recebidos.',
  },
];

/** Most recent changelog entry. */
export const LATEST_CHANGELOG: ChangelogEntry = CHANGELOG[0];

/** Formats an ISO `YYYY-MM-DD` date as `DD/MM/YYYY`. */
export function formatChangelogDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}
