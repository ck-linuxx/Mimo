# utils/sharedGroups/ — Cálculos de Rateio, Formatação e Exportação Excel

Funções puras de cálculo financeiro, formatação, períodos e geração de planilhas `.xlsx` estilizadas.

## Cálculos e Formatação

- `members.ts`: `pickNextMemberColor`, `getMemberDisplayName(member, mode)`, `isMemberActiveAt(member, timestamp)`. **Não recriar:** Não formatar `"<Alias> (Eu)"` nem checar `archivedAt` inline.
- `periods.ts`: `formatPeriodKey`, `parsePeriodKey`, `getCurrentMonthPeriod`, `getYearDateRange`, `getValidExportYearBounds`. **Não recriar:** Não calcular `new Date()` + `getMonthRange()` ou anos válidos inline em hooks/services.
- `splits.ts`: `round2`, `computeEqualPercentages`, `parseSplitHistory`, `appendSplitHistory`, `getSplitsAtDate`.
- `summary.ts`: `filterValidSharedTransactionsForMonth`, `computeSettlementTransfers`, `calculateMonthlyGroupSummary`.
- `sharedFormatters.ts`: `formatOwnerQuotaSigned`, `formatMemberCount`, `formatPercentageLabel`. **Não recriar:** Não formatar `+R$`/`-R$` ou `"N participante(s)"` inline em JSX.

## Exportação Excel (`utils/sharedGroups/export/`)

- `exportSharedGroupExcel.ts`: Ponto de entrada público (`exportSharedGroupExcel({ groupId, startYear, endYear })`); busca os dados e delega montagem e compartilhamento.
- `export/styles.ts`: Estilos de célula (`HEADER_STYLE`, `TOTAL_ROW_STYLE`, etc.), formatos numéricos e helpers de cor (`normalizeHexRgb`, `blendHexWithWhite`, `darkenHex`).
- `export/cells.ts`: Construtores `textCell` e `currencyCell`. **Não recriar** objetos `xlsx-js-style` inline.
- `export/buildSummaryRows.ts`: Linhas de resumo mensal por participante (`appendMemberSummaryRows`) e transferências (`appendTransferRows`).
- `export/buildRows.ts`: Matriz mensal completa de um ano (`buildTransactionRowsForYear`, `buildYearSheetRows`).
- `export/buildWorkbook.ts`: Montagem do `XLSX.WorkBook` multi-ano (`buildSharedGroupWorkbook`), `slugifyFileName` e `shareWorkbookFile`.
