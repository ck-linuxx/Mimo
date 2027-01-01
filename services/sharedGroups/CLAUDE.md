# services/sharedGroups/ — Serviço de Grupos Compartilhados

Camada transacional SQLite para criação e manutenção de grupos compartilhados, participantes, arquivamento retroativo e sincronização com a transação recorrente consolidada da listagem principal.

## Principais Arquivos e Responsabilidades

### `sharedGroupService.ts`
- `createSharedGroup()` / `updateSharedGroupMeta()` / `archiveSharedGroup()`: cria, atualiza ou arquiva grupos (o arquivamento é acionado pela lixeira do card em `sharedGroupsManage.tsx`) (`isActive = false` + `updatedAt`) garantindo sempre a presença do membro dono (`isOwner = true`, `"Eu"`, com `alias` livre e cor individual), ao menos mais um participante e cancelamento das ocorrências auto-consolidadas futuras não pagas (desvinculando recorrências manuais futuras sem exclusão física).
- `addSharedGroupMember()` / `updateSharedGroupMemberDetails()` / `updateSharedGroupPercentages()`: gerencia participantes, cores individuais e snapshots históricos em `splitHistoryJson`.
- `archiveSharedGroupMember()`: define `archivedAt = Date.now()` e redistribui `100%` entre os ativos restantes a partir daquela data, mantendo o histórico retroativo intacto.
- `syncConsolidatedTransactionsForGroup()`: cria (se não existir) ou sincroniza uma série recorrente mensal (`GroupTypeEnum.Recurring`) na listagem principal (`sharedGroupId IS NULL`, `consolidatedSharedGroupId = groupId`), mantendo o `amount` de cada mês atualizado com a cota do usuário dono.
- `linkExistingRecurringTransactionToSharedGroup()`: vincula o grupo exclusivamente a uma transação recorrente já existente na listagem principal e propaga o vínculo para a ocorrência selecionada e todas as ocorrências futuras daquela recorrência.
