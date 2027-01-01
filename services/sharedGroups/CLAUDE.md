# services/sharedGroups/ — Serviço de Grupos Compartilhados

Camada transacional SQLite para grupos compartilhados, participantes, arquivamento retroativo e sincronização com a transação recorrente consolidada.

> **Regra obrigatória:** **Sem consultas Drizzle diretas (`db.select().from(sharedGroups...)`) em telas (`app/`) ou hooks de UI.** Sempre usar `sharedGroupQueries.ts` para leituras ou os serviços abaixo para mutações.

## Módulos e Responsabilidades

- `sharedGroupService.ts` (**barrel**): Re-exporta todos os símbolos públicos de `groupService`, `memberService`, `recurringLinkService` e `consolidationService` para manter compatibilidade com imports existentes.
- `sharedGroupQueries.ts`: Leituras síncronas para formulários e seleção (`getSharedGroupFormInitialData`, `getSharedGroupMembers`, `getSharedGroupById`). **Não recriar** queries Drizzle de grupo/membro em telas.
- `groupService.ts`: Criação, atualização de metadados e arquivamento de grupos (`createSharedGroup`, `updateSharedGroupMeta`, `archiveSharedGroup`, tipos `CreateSharedGroupInput`, `UpdateSharedGroupMetaInput`).
- `memberService.ts`: Adição de participantes, edição de alias/cor, atualização de porcentagens com snapshot histórico, arquivamento retroativo e busca do dono (`addSharedGroupMember`, `updateSharedGroupMemberDetails`, `updateSharedGroupPercentages`, `archiveSharedGroupMember`, `getSharedGroupOwnerMember`).
- `consolidationService.ts`: Criação e sincronização da série recorrente consolidada automática na listagem principal (`AUTO_CONSOLIDATED_NOTE`, `isAutoConsolidatedTransaction`, `resolveDefaultExpenseCategoryId`, `syncConsolidatedTransactionsForGroup`). **Não recriar** verificação manual de `notes === '__auto_shared_consolidated__'` — usar `isAutoConsolidatedTransaction`.
- `recurringLinkService.ts`: Vínculo e desvínculo manual do grupo com transação recorrente existente na listagem principal (`linkExistingRecurringTransactionToSharedGroup`, `unlinkRecurringTransactionFromSharedGroup`).
- `periodHelpers.ts`: Resolução de timestamp `effectiveFrom` ancorado no período mensal (`resolvePeriodEffectiveFrom`).
