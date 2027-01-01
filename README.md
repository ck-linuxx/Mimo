# Mimo — Controle Financeiro Pessoal

**Mimo** é um aplicativo mobile de gestão financeira pessoal com abordagem **100% local-first**. Todos os seus lançamentos, contas, cartões de crédito, metas e conexões via Open Finance ficam armazenados diretamente no dispositivo usando **SQLite** com **Drizzle ORM**, garantindo privacidade, velocidade e funcionamento offline.

---

## ✨ Principais Funcionalidades

- **Gestão Completa de Lançamentos:** Receitas, despesas à vista, parcelamentos e assinaturas/recorrências com cálculo automático de vencimento de fatura (`dueDate` e `billingPeriod`).
- **Contas Bancárias e Cartões de Crédito:** Cadastro com seletor visual de instituições financeiras brasileiras (logos embutidas via SVG e cores institucionais), controle de fechamento/vencimento e acordeão de faturas mensais.
- **Integração Open Finance (Pluggy):**
  - Sincronização incremental e segura (somente leitura) com bancos e cartões conectados no [Meu Pluggy](https://meu.pluggy.ai).
  - **Caixa de Entrada (Staging Inbox):** Nenhum lançamento bancário altera seu saldo sem sua permissão. Revise, edite, ignore ou importe em lote (com barra de progresso em tempo real).
  - **Conciliação Inteligente (Matching):** Detecta lançamentos manuais compatíveis por valor, tipo e proximidade de data para vinculação sem perda de categoria, notas ou comprovantes.
  - **Mapeamento Automático de Bancos:** Sugere automaticamente o ícone, a cor e o nome da instituição ao vincular uma nova conta ou cartão da Pluggy.
  - **Sincronização em Segundo Plano e Notificações:** Busca novos lançamentos ao abrir o app, recuperar conexão ou via *background task*, notificando sobre novos itens pendentes.
- **Investimentos (Pluggy + brapi.dev + Investidor10):** Carteira de investimentos somente leitura, acessível pela Home (card de patrimônio) e pela tela `/investments`.
  - **Resumo e alocação:** Patrimônio total, rendimento (quando informado pela Pluggy) e barra de alocação Renda Fixa vs. Renda Variável, com filtros (`Todos`, `Renda Fixa`, `FIIs & Ações`).
  - **Detalhe por ativo:** Posição atual (quantidade, saldo, preço médio, lucro/prejuízo e cotação atual) e visualização incorporada dos detalhes do ativo no **Investidor10** (`WebView` no mobile / `iframe` na Web para FIIs, ações, BDRs e ETFs, com botão para abrir no navegador).
  - **Relatórios:** Evolução estimada (3 meses) e gráfico de proventos mensais recebidos.
  - **Modo privacidade:** Botão para ocultar todos os valores.
  - **Token brapi opcional:** Configurado em **Integrações → brapi**; sem token, o app usa apenas os dados da Pluggy.
- **Metas Financeiras:** Acompanhamento de objetivos com progresso visual, aportes e resgates integrados às transações.
- **Despesas Compartilhadas (Rateio de Contas):** Divisão de contas da casa entre o usuário (`"Eu"`, com alias/nome real editável) e pessoas fictícias, com cor exclusiva por participante, cálculo automático de quem pagou a mais e para quem transferir, arquivamento com histórico retroativo preservado, sincronização contínua com transação recorrente na listagem principal, importação direta como `"Eu"` e exportação anual estilizada para **Excel (`.xlsx`)** via compartilhamento nativo do sistema.
- **Relatórios e Gráficos Interativos:** Visão consolidada de receitas vs. despesas, gastos por categoria, conta e cartão, assinaturas ativas e provisão futura.
- **Backup e Importação:** Exportação/importação de banco SQLite (`.db`), JSON e extratos OFX/CSV.
- **Segurança e Aparência:** Bloqueio por biometria ( Impressão Digital / Face ID ), temas Claro e Escuro persistidos localmente com tipografia **Inter** e layout responsivo completo para **celulares e tablets** (incluindo modo horizontal / *notebook mode* com navegação lateral e grades em 2 colunas).

---

## 🛠️ Stack Tecnológica

- **Framework:** [Expo SDK 57](https://expo.dev) + [React Native 0.86](https://reactnative.dev) (React 19)
- **Roteamento:** [Expo Router](https://docs.expo.dev/router/introduction/) (navegação baseada em arquivos `(tabs)` e `(stack)`)
- **Banco de Dados Local:** `expo-sqlite` + [Drizzle ORM](https://orm.drizzle.team) (`drizzle-kit` para migrations)
- **Gerenciamento de Estado Assíncrono & Formulários:** `@tanstack/react-query`, `@tanstack/react-form` + `zod`
- **Estilização & Animações:** [NativeWind](https://www.nativewind.dev) (Tailwind CSS) + `react-native-reanimated`
- **Gráficos e Web:** `@wuba/react-native-echarts`, `react-native-svg` e `react-native-webview`
- **Segurança:** `expo-secure-store` (credenciais de API criptografadas no chaveiro nativo) + `expo-local-authentication`
- **Gerenciador de Pacotes:** [Bun](https://bun.sh)

---

## 🚀 Como Configurar e Executar o Projeto

### Pré-requisitos

- **[Bun](https://bun.sh)** instalado (`curl -fsSL https://bun.sh/install | bash`)
- **Node.js** (LTS recomendado para ferramentas auxiliares do ecossistema Expo)
- **Android Studio** (SDK Android configurado em `$HOME/Android/Sdk`) e/ou **Xcode** (para iOS no macOS)

### 1. Instalar dependências

> **Importante:** Este projeto utiliza exclusivamente o **Bun** como gerenciador de pacotes.

```bash
bun install
```

### 2. Iniciar o servidor de desenvolvimento

```bash
# Inicia o Metro Bundler
bun run start

# Executar diretamente no Android (emulador ou dispositivo conectado)
bun run android

# Executar diretamente no iOS
bun run ios

# Executar na Web
bun run web
```

---

## 🗄️ Banco de Dados e Migrations (Drizzle ORM)

O schema do banco SQLite está localizado em [`db/schema.ts`](db/schema.ts) e as migrações geradas ficam na pasta [`drizzle/`](drizzle/). As migrações são aplicadas automaticamente na inicialização do app.

Sempre que alterar o arquivo `db/schema.ts`, gere e valide a nova migration com:

```bash
# Gera a migration SQL e verifica a integridade do journal
bun run db:generate

# Apenas valida se todas as migrations estão registradas corretamente
bun run db:check
```

---

## 📈 Aba de Investimentos

A carteira combina a **Pluggy** (posições do usuário), a **brapi.dev** (cotações e proventos) e o **Investidor10** (página incorporada de detalhes do ativo na tela `/investmentDetail`). Nada é gravado no SQLite — os dados de API ficam em cache no React Query.

### Origem dos dados

```mermaid
flowchart LR
    subgraph Fontes
        P[("Pluggy API<br/>/investments")]
        B[("brapi.dev<br/>cotações, proventos")]
        I10[("Investidor10<br/>página do ativo")]
    end
    subgraph Services
        PI["services/pluggy/investments.ts<br/>(todos os Items, só ACTIVE, dedup por id)"]
        BA["services/brapi/api.ts<br/>(cache 15 min / 24 h)"]
    end
    subgraph Hooks
        H1[usePluggyInvestments]
        H2[useBrapiAsset]
        H3[useInvestmentsReport]
    end
    U["utils/investments<br/>(classifica, calcula lucro, DY, URL Investidor10)"]
    UI["Telas: Home card, /investments,<br/>/investmentDetail, /investmentsReport"]
    SS[("expo-secure-store<br/>Pluggy keys + brapi.token")]

    SS --> PI
    SS --> BA
    P --> PI --> H1
    B --> BA --> H2
    BA --> H3
    H1 --> U
    H2 --> U
    H3 --> U
    U --> UI
    I10 --> UI
```

### Fluxo de carregamento

```mermaid
sequenceDiagram
    actor User as Usuário
    participant Screen as /investments
    participant Pluggy as Pluggy API
    participant Brapi as brapi.dev
    participant Utils as utils/investments

    User->>Screen: Abre a aba
    Screen->>Pluggy: Lista Items e investimentos
    Pluggy-->>Screen: Posições (renda fixa, ações, FIIs)
    Screen->>Utils: Normaliza e classifica (type/subtype)
    Screen->>Brapi: Cotações dos tickers
    alt Token válido
        Brapi-->>Screen: Preço atual
        Screen->>Utils: Recalcula saldo, lucro e preço médio
    else no_token / forbidden / rate_limit
        Brapi-->>Screen: BrapiError
        Screen-->>User: Usa só dados da Pluggy
    end
    Utils-->>Screen: Resumo, alocação e lista de ativos
    Screen-->>User: Cards, filtros e barra de alocação
```

### Relatórios (evolução e proventos)

```mermaid
flowchart TD
    A[Ativos com ticker] --> B{Token brapi?}
    B -- Não --> X[Bloco bloqueado + aviso]
    B -- Sim --> C["Para cada ticker, em sequência<br/>(respeita limite do plano)"]
    C --> D["getHistory<br/>(3 meses, cache 24 h)"]
    C --> E["getDividendsAuto<br/>(ação / FII / fundo)"]
    D --> F["estimateEvolution<br/>(quantidade x preço histórico)"]
    E --> G["receivedDividends + groupByMonth"]
    F --> H[Evolução estimada 3M]
    G --> I[DividendsBarChart: proventos mensais]
```

### Configurando a brapi (opcional)

1. Gere um token em [brapi.dev](https://brapi.dev).
2. No app, acesse **Configurações → Integrações → brapi** e informe o token.
3. O token fica apenas no `expo-secure-store` (`brapi.token`) e **nunca** entra em backups.

> A integração com a Pluggy (seção abaixo) é pré-requisito para ver as posições.

Teste via CLI: `BRAPI_TOKEN=... bun run scripts/brapi-smoke-test.ts quote PETR4`

---

## 🏦 Configurando a Integração Open Finance (Pluggy)

A integração com a Pluggy foi desenhada para uso pessoal no modelo *Client-Side Local-First*:

1. Crie uma conta de desenvolvedor no [Pluggy Dashboard](https://dashboard.pluggy.ai) e obtenha seu `CLIENT_ID` e `CLIENT_SECRET`.
2. Conecte suas instituições financeiras através do [Meu Pluggy](https://meu.pluggy.ai) e copie os **`Item IDs`** de cada conexão bancária (obrigatórios).
3. No aplicativo **Mimo**, acesse **Configurações → Integração Pluggy**:
   - Insira o `PLUGGY_CLIENT_ID`, o `PLUGGY_CLIENT_SECRET` e os `ITEM IDs` (um por linha — campo obrigatório).
   - Toque em **Salvar e testar**. As credenciais são armazenadas exclusivamente no armazenamento seguro do dispositivo (`expo-secure-store` com `WHEN_UNLOCKED_THIS_DEVICE_ONLY`) e **nunca** entram em arquivos de backup exportados.
4. Após a primeira sincronização, vincule cada conta/cartão retornado a uma conta ou cartão local do Mimo (ou crie um novo com 1 toque pelo modal de sugestão inteligente) e revise os lançamentos na **Caixa de Entrada**.

---

## 🤝 Fluxo de Despesas Compartilhadas (Rateio de Contas)

O módulo de **Despesas Compartilhadas** (acessível na aba **Configurações → Rateio / Despesas Compartilhadas**) permite dividir despesas coletivas (como aluguel, luz, internet, mercado e compras parceladas) entre você e outras pessoas fictícias sem poluir seu orçamento individual nem duplicar tabelas de transações.

### Arquitetura e Sincronização com a Listagem Principal

```mermaid
flowchart TD
    SG["Grupo Compartilhado<br/>(shared_groups + histórico de %)"]
    SGM["Participantes Coloridos<br/>('Eu' com Alias livre + Pessoas + archivedAt)"]
    TX_GROUP["Contas Internas do Grupo<br/>(transactions com sharedGroupId != null)<br/>Ocultas da listagem principal"]
    CALC["Motor Mensal de Rateio<br/>(Cota, Já Pagou, Saldo e Transferências)"]
    TX_REC["Série Recorrente Consolidada na Lista Principal<br/>(transaction_groups + transactions recorrentes)<br/>Valor sincronizado = Cota do Usuário"]
    MODAL["TransactionDetailsModal<br/>(Card paginado 'Contas do Rateio')"]
    XLSX["Exportação Excel (.xlsx)<br/>(Filtro De/Até Anos + Colunas Jan..Dez + Share Nativo)"]

    SG --> SGM
    SG --> TX_GROUP
    SGM --> TX_GROUP
    TX_GROUP --> CALC
    SGM --> CALC
    CALC --> TX_REC
    TX_REC --> MODAL
    CALC --> XLSX
```

### Como o Fluxo Funciona Passo a Passo

```mermaid
sequenceDiagram
    actor User as Usuário
    participant Settings as Configurações / Grupo
    participant Form as Adicionar / Editar / Importar
    participant Engine as sharedGroupService
    participant MainList as Listagem Principal (Transações)

    User->>Settings: Cria grupo ("Eu" com Alias livre + participantes com cores)
    Settings->>Engine: Distribui % inicial (100 / N) e salva snapshot histórico
    User->>Form: Lança, move ou importa conta (à vista, parcelada ou recorrente)
    Form->>Engine: Grava sharedGroupId + pessoa responsável na conta
    Engine->>MainList: Oculta a conta individual da listagem principal
    Engine->>MainList: Cria ou atualiza a transação recorrente consolidada (atual e futuras)
    User->>MainList: Abre detalhes da transação consolidada ("Rateio")
    MainList-->>User: Exibe todas as contas do grupo no mês + para quem enviar
    User->>Settings: Toca em Exportar Excel e seleciona o range de anos (De / Até)
    Settings-->>User: Gera .xlsx colorido por ano (colunas Jan..Dez) e abre Share do sistema
```

### Regras de Negócio Principais

1. **Participante `"Eu"`, Alias Editável e Cores por Pessoa:**
   - Ao criar qualquer grupo, o usuário do app é incluído automaticamente como `"Eu"` (`isOwner = true`), podendo definir livremente um **Alias com seu nome real** a qualquer momento. Na tela do grupo o nome aparece como `"<Seu Alias> (Eu)"` e, na planilha Excel compartilhada, aparece apenas `"<Seu Alias>"` para evitar qualquer confusão entre quem receber o arquivo.
   - Cada participante possui uma **cor individual** que separa visualmente seus cards, chips nas transações, transferências e blocos na planilha Excel.
2. **Cálculo de Saldo Individual e Transferências (`Para quem enviar`):**
   - Para cada mês, calcula-se quanto cada participante ativo desembolsou em contas no próprio nome (`pago`) e quanto deveria pagar conforme sua porcentagem vigente (`cota = Total do Mês × %`).
   - $\text{Saldo} = \text{Pago} - \text{Cota}$: saldo **positivo** indica quem pagou a mais (tem a receber) e saldo **negativo** indica quem deve pagar. Um algoritmo *min-cash-flow* gera automaticamente quem deve transferir quanto para quem.
3. **Arquivamento com Histórico Retroativo (`archivedAt`):**
   - Ao arquivar um participante, a data do arquivamento é salva e as porcentagens futuras são redistribuídas entre os ativos restantes.
   - Todas as transações até `archivedAt` permanecem visíveis e calculadas com a porcentagem da época; transações com data posterior a `archivedAt` (incluindo parcelas ou recorrências futuras no nome daquele participante) são automaticamente ignoradas.
4. **Vínculo com Transação Recorrente na Listagem Principal:**
   - O grupo mantém uma **série recorrente mensal** na listagem principal sempre atualizada com a cota que cabe ao usuário pagar, exibindo no `TransactionDetailsModal` o card paginado com todas as contas que compõem aquele valor (no mesmo padrão das transações importadas).
   - Caso você já possua uma transação recorrente manual na listagem principal, é possível vinculá-la ao grupo — propagando o vínculo automaticamente para a ocorrência do mês escolhido e **todas as ocorrências futuras**.
5. **Inclusão, Edição e Importação:**
   - **Adicionar Transação:** checkbox para enviar ao grupo e escolher a pessoa responsável na conta, propagando para todas as ocorrências em compras parceladas ou recorrentes.
   - **Editar Transação:** permite alterar a categoria e mover uma transação existente para dentro (ou fora) de um grupo conforme o escopo (`Apenas esta`, `Esta e futuras`, `Todas do grupo`), removendo-a da listagem principal.
   - **Importação (OFX/CSV e Pluggy):** opção de importar lançamentos diretamente para um grupo compartilhado atribuindo-os automaticamente ao participante `"Eu"`.
6. **Exportação para Excel (`.xlsx`) por Ano:**
   - Permite selecionar o intervalo de anos (`De` / `Até`), gerando **1 aba por ano** com os **12 meses em colunas (`Jan`..`Dez`) + `Total Ano`**, identificando parcelas no formato `Parcelada (2 de 12x)`, blocos coloridos de resumo por pessoa, tabela `PARA QUEM ENVIAR`, legenda explicativa dos campos e abertura imediata da bandeja nativa de compartilhamento do sistema operacional.

---

## 📂 Estrutura de Pastas

Cada módulo principal possui seu próprio arquivo `CLAUDE.md` com documentação detalhada de arquitetura e regras de negócio:

```text
├── app/
│   ├── (tabs)/          # Telas principais (Início, Transações, Adicionar, Relatórios, Configurações)
│   └── (stack)/         # Fluxos em pilha (Metas, Detalhes de Conta/Cartão, Importação, Pluggy Settings/Inbox)
├── components/
│   ├── bank/            # Catálogo de bancos brasileiros, logos SVG e BankPicker
│   ├── charts/          # Gráficos Donut e ECharts
│   ├── investments/     # Cards, filtros, alocação e gráfico de proventos da carteira
│   ├── import/          # Componentes de importação de arquivos OFX/CSV/Backup
│   ├── pluggy/          # Modais e itens da Caixa de Entrada Pluggy (BankMappingModal, ImportEditModal, etc.)
│   ├── reports/         # Cards analíticos da tela de Relatórios
│   └── sharedGroups/    # Modais de rateio, vínculo recorrente, exportação Excel e card de contas vinculadas
├── constants/           # Chaves de cache do React Query e rotas de API
├── db/                  # Cliente SQLite e definição de tabelas (Drizzle ORM)
├── drizzle/             # Arquivos SQL de migração versionados
├── hooks/
│   └── sharedGroups/    # Hooks paginados DB-level e exportação Excel de grupos compartilhados
├── services/
│   ├── brapi/           # Cliente brapi.dev (cotações, histórico, proventos) e token seguro
│   ├── pluggy/          # Cliente HTTP Pluggy, autenticação, sync incremental, conciliação e background task
│   └── sharedGroups/    # Serviço transacional de grupos compartilhados, arquivamento e sync recorrente
├── themes/              # Paletas Light/Dark e contexto de tema
├── types/               # Tipagens TypeScript e enums globais
└── utils/
    └── sharedGroups/    # Motor puro de cálculo de rateio retroativo e gerador de planilhas .xlsx estilizadas
```

---

## 🧪 Qualidade de Código e Build

```bash
# Verificar lint e formatação (ESLint + Prettier)
bun run lint

# Corrigir automaticamente problemas de lint e formatação
bun run format

# Gerar APK de preview localmente (requer Android SDK configurado)
bun run build:apk

# Gerar AAB de produção via EAS Build
bun run build:aab
```

