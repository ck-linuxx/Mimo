# components/sharedGroups/ — Componentes de Despesas Compartilhadas

Modais e cards reutilizáveis do fluxo de rateio de contas compartilhadas.

## Principais Arquivos e Responsabilidades

- `SharedGroupCard.tsx`: card padrão de listagem de grupos com container de ícone `48x48` (`rounded-xl`), participantes ativos coloridos e totais do mês. Sem chevron; aceita `onArchive` opcional que renderiza botão de lixeira (`trash-2`, `expenseColor`, `w-9 h-9 rounded-xl`) para arquivar o grupo (a confirmação é responsabilidade da tela).
- `LinkedSharedTransactionsCard.tsx`: card paginado exibido dentro de `TransactionDetailsModal` quando a transação é a consolidada de um grupo compartilhado, mostrando todas as contas pagas no mês, cores/responsáveis e transferências de acerto.
- `ManageMemberPercentagesModal.tsx`: modal animado (`SPRING_MODAL`) para ajustar porcentagens com validação de `100%`, dividir igualmente, adicionar pessoas, editar nome/alias livre do usuário dono e cor individual, e arquivar participantes.
- `SharedSettlementLinkModal.tsx`: modal com navegação mensal, busca e `PaginatedList` para vincular o rateio do grupo a uma transação recorrente existente da listagem principal (propagando para as futuras).
- `ExportSharedExcelModal.tsx`: modal animado para escolher o intervalo de anos (`De` / `Até`) antes de gerar e abrir o compartilhamento nativo do arquivo `.xlsx`.
