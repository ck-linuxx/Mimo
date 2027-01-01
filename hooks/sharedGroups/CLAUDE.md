# hooks/sharedGroups/ — Hooks de Grupos Compartilhados

Hooks de consulta, estado de formulário e ações para o domínio de despesas compartilhadas. **Consulte este catálogo antes de criar estado ou queries inline em telas.**

## Principais Arquivos e Responsabilidades

- `useSharedGroups.ts`: **O que faz:** Lista grupos ativos com participantes e resumo do mês atual (usa `getCurrentMonthPeriod` de `utils/sharedGroups/periods`). **Usado em:** `settings.tsx`, `sharedGroupsManage.tsx`, `sharedGroupSelect.tsx`, modais de importação.
- `useSharedGroupDetail.ts`: **O que faz:** Carrega grupo, participantes, resumo mensal (`SharedGroupMonthlyResult`), transação consolidada do mês e intervalo de anos válidos (`getValidExportYearBounds`). **Usado em:** `sharedGroupDetail.tsx`.
- `useSharedGroupTransactionsPaginated.ts`: **O que faz:** Listagem paginada DB-level (`limit/offset` + `COUNT(*)`) das transações do grupo no mês, aplicando `archivedAt`. **Usado em:** `sharedGroupDetail.tsx`, `LinkedSharedTransactionsCard`.
- `useRecurringLinkCandidatesPaginated.ts`: **O que faz:** Busca paginada DB-level de transações recorrentes da listagem principal para vinculação manual. **Usado em:** `SharedSettlementLinkModal`.
- `useExportSharedGroupExcel.ts`: **O que faz:** Encapsula `exportSharedGroupExcel` com loading/erro e `setTimeout` para fechamento fluido do modal. **Usado em:** `sharedGroupDetail.tsx`.
- `useSharedGroupForm.ts`: **O que faz:** Gerencia o estado comum dos formulários de criação/edição de grupo (`name`, `description`, `color`, `icon`, `category`, `account`, `ownerAlias`, `ownerColor`, `hasNameError`, `submitting`). **Usado em:** `sharedGroupCreate.tsx`, `sharedGroupEdit.tsx`. **Não recriar:** Não declarar os 8 `useState` do formulário de grupo diretamente nas telas.
- `useDraftParticipants.ts`: **O que faz:** Gerencia a lista de rascunhos de participantes na criação de grupo (`addDraft`, `removeDraft`, `updateDraft`, `previewSplits`, `filled`, `toggleColor`). **Usado em:** `sharedGroupCreate.tsx`. **Não recriar:** Não manipular array de rascunhos e `computeEqualPercentages` inline na tela.
- `useTransactionSharedGroup.ts`: **O que faz:** Gerencia seleção de grupo e membros ativos para formulários de transação (`selectedSharedGroup`, `groupMembers`, `applySharedGroupSelection`, `resetSharedGroup`, `syncMemberOnDateChange`, `isSelectedMemberActiveAt`), usando `services/sharedGroups/sharedGroupQueries.ts`. **Usado em:** `addTransaction.tsx`, `editTransaction.tsx`. **Não recriar:** Nunca consultar `sharedGroups`/`sharedGroupMembers` via Drizzle direto em telas de transação.
- `useSharedGroupDetailActions.ts`: **O que faz:** Concentra os handlers de mutação/exportação do detalhe do grupo (vincular/desvincular recorrente, salvar `%`, adicionar/editar/arquivar membro, exportar Excel) com alertas via `useCustomAlert`. **Usado em:** `sharedGroupDetail.tsx`.
- `useMemberPercentagesDraft.ts`: **O que faz:** Gerencia estado de rascunho das porcentagens, divisão igualitária, edição inline e adição de membro no modal de gerenciamento. **Usado em:** `ManageMemberPercentagesModal`.
- `useArchiveSharedGroup.ts`: **O que faz:** Exibe confirmação `showDestructive` e executa `archiveSharedGroup` + `onArchived`. **Usado em:** `sharedGroupsManage.tsx`.
