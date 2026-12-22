# components/investments/ — Componentes de Investimentos

Componentes da carteira de investimentos (Pluggy + brapi), seguindo NativeWind (`className`) e animações `react-native-reanimated` com `SPRING_BOUNCE`.

| Arquivo                     | Responsabilidade                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `InvestmentHeader.tsx`      | Header das telas de investimentos (voltar, ocultar valores, refresh opcional)                                     |
| `InvestmentSummaryCard.tsx` | Card de patrimônio total, botão **Relatórios**, rendimento total (quando informado pela Pluggy) e `AllocationBar` |
| `AllocationBar.tsx`         | Barra horizontal segmentada (Renda Fixa vs. Renda Variável) com legenda                                           |
| `InvestmentFilterChips.tsx` | Chips animados de filtro (`Todos`, `Renda Fixa`, `FIIs & Ações`)                                                  |
| `InvestmentAssetCard.tsx`   | Card interativo de cada ativo com ícone por subtipo, quantidade, saldo e lucro condicional                        |
| `InvestmentPositionCard.tsx` | Card de posição atual do ativo (saldo, lucro/rentabilidade, cotas e cotação atual)                                |
| `InvestmentHistoryCard.tsx`  | Card de histórico de 3 meses (`AreaChart` + `BrapiStatusBanner`) ou aviso informativo para ativos sem ticker      |
| `BrapiStatusBanner.tsx`     | Aviso para falhas da brapi (`no_token` com CTA para `/brapiSettings`, `forbidden`, `rate_limit`)                  |
| `DividendsBarChart.tsx`     | Gráfico de barras ECharts SVG dos últimos 3 meses de proventos                                                    |
| `InvestmentsHomeCard.tsx`   | Card compacto na Home (abaixo de Próximas Metas) com patrimônio total e atalho para `/investments`                |
