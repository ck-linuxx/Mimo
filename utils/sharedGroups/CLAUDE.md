# utils/sharedGroups/ — Cálculos de Rateio e Exportação Excel

Funções puras de cálculo financeiro para despesas compartilhadas, histórico retroativo de porcentagens e geração de planilhas `.xlsx` estilizadas.

## Principais Arquivos e Responsabilidades

### `sharedCalculations.ts`
- `pickNextMemberColor()`: escolhe automaticamente a próxima cor ainda não usada a partir de `PRESET_COLORS` (`utils/categoryConstants.ts`).
- `getMemberDisplayName(member, mode)`: exibe `"<Alias> (Eu)"` na UI do app e `"<Alias>"` (digitado livremente pelo usuário) no Excel exportado.
- `computeEqualPercentages()`: distribui `100.00%` igualmente ajustando centavos residuais no membro dono (`isOwner`).
- `parseSplitHistory()`, `appendSplitHistory()` e `getSplitsAtDate()`: resolvem o snapshot de porcentagens vigente na data exata de cada transação (`effectiveFrom <= tx.date`).
- `isMemberActiveAt()` e `filterValidSharedTransactionsForMonth()`: usam `getMonthRange()` (`utils/calendar.ts`) e garantem que transações até `archivedAt` sejam preservadas retroativamente e transações após `archivedAt` sejam ignoradas.
- `calculateMonthlyGroupSummary()` e `computeSettlementTransfers()`: calculam `pago`, `cota`, `saldo = pago - cota` e transferências *min-cash-flow* (`Origem → Destino`).

### `exportSharedGroupExcel.ts`
- `exportSharedGroupExcel({ groupId, startYear, endYear })`: gera um arquivo `.xlsx` (via `xlsx-js-style`) com **1 aba para cada ano** dentro do intervalo `De .. Até` selecionado pelo usuário e **12 colunas mensais** (`MONTH_SHORT` de `utils/billingCycle.ts`) + `Total Ano`.
- Reutiliza `PAYMENT_TYPE_OPTIONS` (`utils/transactionLabels.ts`) formatando parcelas como `Parcelada (X de Yx)`, aplica cores individuais de célula por participante, inclui blocos de resumo do cálculo, transferências do mês e legenda explicativa, e aciona imediatamente o compartilhamento nativo do sistema via `expo-sharing`.
