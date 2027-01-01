# mimoV2 — Índice de Documentação

## Instruções para agentes IA

> **Gerenciador de pacotes:** Sempre use **bun** / **bunx** para instalar dependências ou executar scripts e CLIs (`bun add`, `bun remove`, `bun run`, `bunx`, etc.). Nunca use npm, npx, yarn ou pnpm.

> **Carregamento on-demand:** Antes de iniciar qualquer tarefa, identifique o domínio relevante na tabela abaixo e leia **apenas** o `CLAUDE.md` correspondente. Ignore os demais para economizar contexto.

> **Manutenção:** Após implementar qualquer nova funcionalidade em uma pasta nova, crie o `CLAUDE.md` dentro dela documentando o módulo e adicione uma linha na tabela abaixo com o caminho e uma descrição de uma linha.

> **Animações obrigatórias:** Todo componente interativo deve ter animação. Usar `react-native-reanimated` (`withSpring` / `withTiming`) — nunca `Animated` do React Native core. Usar sempre as constantes de spring definidas no arquivo (`SPRING_BOUNCE`, `SPRING_SLIDE`, `SPRING_MODAL`) — nunca passar literais `{ damping, stiffness }` diretamente em `withSpring()`. Ver valores, exemplos e proibições em [components/CLAUDE.md](components/CLAUDE.md).

> **Refetch obrigatório ao retornar para telas com dados dinâmicos:** Toda tela de tab ou listagem que exibe dados mutáveis (contas, cartões, metas, relatórios, transações) **deve** chamar `refetch()` de todos os seus hooks de query no momento em que a tela recebe foco, usando `useFocusEffect` + `useCallback` de `expo-router`. Isso evita dados stale quando o usuário retorna de telas de criação/edição. Exceção: telas exclusivamente estáticas ou onde nenhuma mutação de dados é possível nos fluxos de navegação que levam a elas.
>
> ```tsx
> import { useFocusEffect } from 'expo-router';
>
> useFocusEffect(
>   useCallback(() => {
>     refetchA();
>     refetchB();
>   }, [refetchA, refetchB]),
> );
> ```

> **Confirmação obrigatória em botões de ação:** Cada botão de ação sobre transações (ex.: Importar, Ocultar/Ignorar, Desfazer, Vincular, Aplicar atualização do banco e Ações em lote) **deve** possuir um modal de confirmação explícito usando `useCustomAlert.showConfirm()`, descrevendo a ação e apresentando os dados chave da transação (descrição, conta/cartão, data e valor) antes de persistir qualquer alteração.

> **Comentários apenas de documentação:** Adicione **somente** comentários de documentação JSDoc (`/** ... */`) em **inglês**. Qualquer outro tipo de comentário (`// ...`, `/* ... */` não-doc, `{/* ... */}` em JSX) **não deve** ser adicionado ao código, exceto diretivas estritamente necessárias de compilador/linter (`@ts-ignore`, `@ts-expect-error`, `eslint-disable`). Ver [.agents/rules/comments.md](.agents/rules/comments.md).

> **Componentização e reuso (obrigatório):** Antes de criar um componente, hook ou util, consulte o `CLAUDE.md` da pasta (`components/CLAUDE.md`, `components/sharedGroups/CLAUDE.md`, `hooks/CLAUDE.md`, `utils/CLAUDE.md`) e reutilize o que já existe — cada item documentado traz a linha "Não recriar". Limites alvo: telas em `app/` ≤ 250 linhas, componentes ≤ 200, hooks ≤ 200, services/utils ≤ 400. Telas só compõem componentes e hooks; lógica de formulário vai em hooks, consultas Drizzle em `services/`, formatação em `utils/` (nunca formatar data/valor inline). Ao criar/alterar componente, hook ou util, atualize o `CLAUDE.md` correspondente descrevendo o que faz e suas props principais.

## Convenção

Toda pasta de funcionalidade **deve** conter um `CLAUDE.md` próprio descrevendo:
- O que o módulo faz
- Principais arquivos e responsabilidades
- Convenções e decisões de design relevantes

---

## Mapa de Módulos

| Módulo | Documentação | Descrição |
|--------|-------------|-----------|
| `db/` | [db/CLAUDE.md](db/CLAUDE.md) | Schema financeiro — Drizzle ORM + SQLite local (contas, cartões, transações, metas) |
| `themes/` | [themes/CLAUDE.md](themes/CLAUDE.md) | Paleta de cores dark/light + hook `useTheme` com persistência via SQLite (tabela `settings`) |
| `types/` | [types/index.ts](types/index.ts) | Enums TypeScript e re-exportação dos tipos inferidos do Drizzle — um arquivo por tabela |
| `utils/` | [utils/CLAUDE.md](utils/CLAUDE.md) | Funções utilitárias puras (`formatCurrency`, `useCurrencyInput`, labels, frequências) |
| `utils/investments/` | [utils/investments/CLAUDE.md](utils/investments/CLAUDE.md) | Funções puras de classificação, normalização, resumo, proventos e evolução de investimentos |
| `utils/sharedGroups/` | [utils/sharedGroups/CLAUDE.md](utils/sharedGroups/CLAUDE.md) | Motor de cálculo de rateio retroativo, transferências e exportação Excel anual (`.xlsx`) |
| `hooks/` | [hooks/CLAUDE.md](hooks/CLAUDE.md) | Hooks de query SQLite dedicados por entidade + `useCustomAlert` + hooks Pluggy/brapi e `usePrivacyMode` |
| `hooks/sharedGroups/` | [hooks/sharedGroups/CLAUDE.md](hooks/sharedGroups/CLAUDE.md) | Hooks paginados DB-level e de exportação Excel para grupos de despesas compartilhadas |
| `components/` | [components/CLAUDE.md](components/CLAUDE.md) | Componentes React Native com regras de theming via `themes/colors.ts` |
| `components/sharedGroups/` | [components/sharedGroups/CLAUDE.md](components/sharedGroups/CLAUDE.md) | Modais de ajuste de %, vínculo recorrente, seleção de anos para Excel e card de contas do rateio |
| `components/investments/` | [components/investments/CLAUDE.md](components/investments/CLAUDE.md) | Cards, header, filtros e gráficos ECharts da carteira de investimentos e atalho na Home |
| `components/bank/` | [components/bank/CLAUDE.md](components/bank/CLAUDE.md) | Lista de bancos (BrasilAPI), logos embutidas e seletor usado em contas e cartões |
| `components/pluggy/` | [components/pluggy/CLAUDE.md](components/pluggy/CLAUDE.md) | Modais e componentes da integração Pluggy (BankMappingModal, ImportEditModal, InboxFilters, InboxItem) |
| `components/calendar/` | [components/calendar/CLAUDE.md](components/calendar/CLAUDE.md) | Calendário mensal de transações (`MonthCalendar`) e lista de eventos do dia (`DayEvents`) |
| `components/charts/` | [components/charts/CLAUDE.md](components/charts/CLAUDE.md) | Gráficos interativos via @wuba/react-native-echarts + react-native-svg (DonutChart) |
| `components/reports/` | [components/reports/CLAUDE.md](components/reports/CLAUDE.md) | Cards compactos de relatório que agregam chart + seleção + listagem paginada |
| `services/pluggy/` | [services/pluggy/CLAUDE.md](services/pluggy/CLAUDE.md) | Integração Open Finance com a Pluggy (auth, cursor sync `/v2/transactions`, staging inbox, matching, notificações) |
| `services/brapi/` | [services/brapi/CLAUDE.md](services/brapi/CLAUDE.md) | Cotações da brapi.dev (`/api/v2/stocks/quote`), token no SecureStore, tratamento 401/403/404/429 |
| `services/sharedGroups/` | [services/sharedGroups/CLAUDE.md](services/sharedGroups/CLAUDE.md) | CRUD transacional de grupos compartilhados, arquivamento retroativo e sync recorrente na lista principal |
| `app/(stack)/` | [app/(stack)/CLAUDE.md](app/(stack)/CLAUDE.md) | Telas em stack — fluxo dedicado de metas, grupos compartilhados e integração Pluggy |

