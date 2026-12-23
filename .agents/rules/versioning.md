# Regra: Atualizar a versão e o changelog a cada alteração

## Obrigatório

Toda alteração que modifique o código do app (feature, correção, refactor, UI) deve incluir o bump da versão, seguindo [SemVer](https://semver.org) (`MAJOR.MINOR.PATCH`):

| Tipo de alteração                                          | Bump    | Exemplo           |
| ---------------------------------------------------------- | ------- | ----------------- |
| Quebra de compatibilidade (ex.: mudança que exige reset)   | `MAJOR` | `1.2.0` → `2.0.0` |
| Nova funcionalidade (`feat`)                               | `MINOR` | `1.2.0` → `1.3.0` |
| Correção, ajuste de UI, refactor, performance (`fix` etc.) | `PATCH` | `1.2.0` → `1.2.1` |

Alterações apenas de documentação (README, `CLAUDE.md`, rules) **não** exigem bump.

## Onde atualizar (sempre os dois, com o mesmo valor)

1. `package.json` → campo `"version"`
2. `app.json` → campo `expo.version`
3. `constants/changelog.ts` → adicionar **no topo** do array `CHANGELOG` uma nova entrada `{ version, date, message }`

## Changelog (junto com o bump)

- Toda nova versão **deve** ter uma entrada em `CHANGELOG` (`constants/changelog.ts`), com `version` (igual à do app), `date` (`YYYY-MM-DD`, data atual) e `message` (resumo curto, em português, do que há de novo).
- A `message` é voltada ao usuário final: **nada técnico**. Não cite APIs, bibliotecas, serviços, nomes de arquivos, hooks, banco de dados ou termos de código. Descreva apenas o que o usuário passa a poder ver ou fazer (1 a 2 frases).
- Mantenha a ordem da mais recente para a mais antiga; nunca apague nem edite entradas antigas.
- O modal "Sobre o App" exibe **apenas** a entrada mais recente (`LATEST_CHANGELOG`). Não mostre o histórico completo.
- A `version` da primeira entrada deve ser sempre igual à de `package.json` e `app.json`.

## Regras

- **Nunca** escreva a versão fixa no código. A tela de Configurações ("Sobre o App") lê `Constants.expoConfig?.version` (`expo-constants`); mantenha esse padrão.
- Os dois arquivos nunca podem ficar com versões diferentes.
- Faça o bump na mesma alteração/commit, antes de finalizar a tarefa, e informe a nova versão no resumo final.
- Se houver dúvida entre `MINOR` e `PATCH`, pergunte ao usuário.
