# utils/sharedGroups/ — Cálculos de Rateio, Formatação e Exportação Excel

Funções puras de cálculo financeiro, formatação, períodos e geração de planilhas `.xlsx` estilizadas.

## Cálculos e Formatação

- `members.ts`: `pickNextMemberColor`, `getMemberDisplayName(member, mode)`, `isMemberActiveAt(member, timestamp)`. **Não recriar:** Não formatar `"<Alias> (Eu)"` nem checar `archivedAt` inline.
- `periods.ts`: `formatPeriodKey`, `parsePeriodKey`, `getCurrentMonthPeriod`, `getYearDateRange`, `getValidExportYearBounds`. **Não recriar:** Não calcular `new Date()` + `getMonthRange()` ou anos válidos inline em hooks/services.
- `splits.ts`: `computeEqualPercentages`, `parseSplitHistory`, `appendSplitHistory`, `getSplitsAtDate` (arredondamento `round2` fica em `utils/number.ts`).
- `summary.ts`: `filterValidSharedTransactionsForMonth`, `computeSettlementTransfers`, `calculateMonthlyGroupSummary`.
- `sharedFormatters.ts`: `formatOwnerQuotaSigned`, `formatMemberCount`, `formatPercentageLabel`. **Não recriar:** Não formatar `+R$`/`-R$` ou `"N participante(s)"` inline em JSX.

## Exportação Excel (`utils/sharedGroups/export/`)

- **Layout da aba anual (16 colunas, `A`–`P`)**:
  - Banner (`A1:P1`) e subtítulo (`A2:P2`), seguidos pelo cabeçalho `DESPESAS` | `Parcelas` (`B:C` mescladas) | `Jan/YY`..`Dez/YY` (`D`–`O`) | `Total <Ano>` (`P`).
  - Lançamentos agrupados por pagador (`PAGO POR <NOME>` → itens → `Subtotal <Nome>`), coloridos com a cor de cada participante no app (`blendHexWithWhite`), consolidando recorrências (`Mensal`) e parcelamentos (`<N>x`) em linha única.
  - `TOTAL GERAL` em âmbar (`#FDE68A`), seguido por linhas `Cota <Nome>` **apenas quando a divisão do grupo for desigual** em algum mês do ano.
  - Bloco inferior `PARA QUEM ENVIAR` (`De` | `Para` | 12 meses | `Total <Ano>`), sem tabela intermediária de métricas nem legenda.
  - Cabeçalhos principais em `#1E3A8A`, cabeçalho `Total <Ano>` em `#5B21B6` e células da coluna `Total <Ano>` em `#DDD6FE`.
- `exportSharedGroupExcel.ts`: Ponto de entrada público (`exportSharedGroupExcel({ groupId, startYear, endYear })`); busca os dados e delega montagem e compartilhamento.
- `export/styles.ts`: Estilos de célula (`HEADER_STYLE`, `TOTAL_COL_HEADER_STYLE`, `TOTAL_COL_CELL_STYLE`, `TOTAL_ROW_STYLE`, etc.), formatos numéricos e helpers de cor (`normalizeHexRgb`, `blendHexWithWhite`, `darkenHex`).
- `export/cells.ts`: Construtores `textCell` e `currencyCell`. **Não recriar** objetos `xlsx-js-style` inline.
- `export/buildSummaryRows.ts`: Bloco inferior de transferências mensais (`appendTransferRows`).
- `export/buildRows.ts`: Matriz mensal completa de um ano (`buildTransactionRowsForYear`, `buildYearSheetRows`), agrupamento por pagador, cotas condicionais e índices de merge `B:C`.
- `export/buildWorkbook.ts`: Montagem do `XLSX.WorkBook` multi-ano (`buildSharedGroupWorkbook`), `slugifyFileName` e `shareWorkbookFile`.
