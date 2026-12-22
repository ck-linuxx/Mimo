# utils/investments/ — Utilitários de Investimentos

Funções puras (sem dependência de React Native) para classificação, normalização e cálculos da carteira.

| Arquivo | Responsabilidade |
|---|---|
| `investments.ts` | Classificação (`type`/`subtype`), normalização de `PluggyInvestmentDto`, preço médio/lucro, resumo da carteira, proventos recebidos, agrupamento mensal, DY 12M e evolução estimada (3M) |
| `format.ts` | Máscara de privacidade (`mask`), formatação de percentuais, moeda com sinal, cotas e datas |
| `investments.test.ts` | Testes unitários executados via `bun test utils/investments` |
