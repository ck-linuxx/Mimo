# hooks/sharedGroups/ — Hooks de Grupos Compartilhados

Hooks de leitura paginada DB-level e exportação Excel para o domínio de despesas compartilhadas.

## Principais Arquivos e Responsabilidades

- `useSharedGroups.ts`: lista grupos ativos com seus participantes e resumo do mês atual (usado em `settings.tsx`, `sharedGroupsManage.tsx`, `sharedGroupSelect.tsx` e modais de importação).
- `useSharedGroupDetail.ts`: carrega grupo, participantes, resumo mensal (`SharedGroupMonthlyResult`), transação recorrente consolidada do mês e limites de ano (`minYear` / `maxYear`) disponíveis para exportação.
- `useSharedGroupTransactionsPaginated.ts`: listagem paginada real (`limit/offset` + `COUNT(*)` separado sem `JOIN`) das transações de um grupo no mês, aplicando a regra de corte `archivedAt` diretamente no SQLite.
- `useRecurringLinkCandidatesPaginated.ts`: busca paginada DB-level de transações recorrentes (`GroupTypeEnum.Recurring`) da listagem principal para vinculação manual.
- `useExportSharedGroupExcel.ts`: encapsula `exportSharedGroupExcel` com estado de loading/erro e adiamento breve do trabalho pesado (`setTimeout`) para fechamento fluido do modal antes da folha de compartilhamento nativa.
