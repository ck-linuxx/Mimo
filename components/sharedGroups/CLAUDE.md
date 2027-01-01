# components/sharedGroups/ — Componentes de Despesas Compartilhadas

Componentes reutilizáveis do fluxo de rateio de contas compartilhadas. **Consulte este catálogo antes de criar qualquer novo componente ou card inline.**

## Estrutura de Pastas

```
components/sharedGroups/
  form/     ← Blocos dos formulários de criação e edição de grupo
  detail/   ← Seções e modais da tela de detalhe do grupo
```

## Primitivos, Cards e Integrações (raiz)

- `MemberAvatar.tsx`: **O que faz:** Exporta `MemberAvatar` (quadrado colorido com ícone `user-check`/`user`), `MemberChip` (pill nome + cor) e `MemberColorDot` (bolinha colorida). **Props-chave:** `color`, `isOwner?`, `size?`, `label?`. **Usado em:** `SharedGroupCard`, `SharedGroupSelectItem`, `MemberPercentageRow`, `MemberBalancesCard`, `SettlementTransfersCard`, `LinkedTransactionRow`, `SettingsSharedGroupsCard`, `ManageMemberPercentagesModal`. **Não recriar:** Não montar `<View style={{ backgroundColor: color + '20' }}>` com `<Feather name="user" />` inline.
- `SharedGroupSummaryRow.tsx`: **O que faz:** Exibe total do grupo no mês e cota do dono em layout empilhado (`stacked`) ou assinado (`signed`, `+R$` / `-R$`). **Props-chave:** `totalAmount`, `ownerQuota`, `variant?: 'stacked' | 'signed'`. **Usado em:** `SharedGroupCard`, `LinkedSharedTransactionsCard`. **Não recriar:** Não formatar "Total / Sua parte" inline.
- `AnimatedPillAction.tsx`: **O que faz:** Botão pill animado com `SPRING_BOUNCE`, ícone Feather e label. **Props-chave:** `label`, `icon`, `color`, `onPress`, `disabled?`. **Usado em:** `RecurringLinkSection`, `MemberBalancesCard`. **Não recriar:** Não criar botões pill animados com `withSpring` inline.
- `SharedGroupCard.tsx`: **O que faz:** Card padrão de listagem de grupos com ícone `48x48`, `MemberChip`s, `SharedGroupSummaryRow` e botão opcional de arquivar (`onArchive`). **Props-chave:** `item`, `onPress`, `onArchive?`. **Usado em:** `sharedGroupsManage.tsx`. **Não recriar:** Não duplicar layout de card de grupo em listas de gerenciamento.
- `SharedGroupSelectItem.tsx`: **O que faz:** Item de lista para `EntitySelector` no seletor de grupo. **Props-chave:** `item`, `isSelected`. **Usado em:** `sharedGroupSelect.tsx`. **Não recriar:** Não montar row de grupo inline em `EntitySelector`.
- `SharedGroupsEmptyState.tsx`: **O que faz:** Estado vazio de grupos compartilhados com ícone, mensagem e botão CTA. **Props-chave:** `onCreatePress`. **Usado em:** `sharedGroupsManage.tsx`. **Não recriar:** Não escrever empty state de grupos inline na tela.
- `SettingsSharedGroupsCard.tsx`: **O que faz:** Conteúdo da aba de Grupos Compartilhados na tela de configurações (loading, estado vazio e cards). **Props-chave:** `groups`, `loading`, `onNavigateGroup`, `onCreateGroup`. **Usado em:** `app/(tabs)/settings.tsx`. **Não recriar:** Não manter lista de grupos inline em `settings.tsx`.
- `SharedExpenseSection.tsx`: **O que faz:** Exporta `SharedExpenseSection` (toggle + seletor de grupo via `selectionStore` + `SharedMemberSelector`) e `ImportSharedGroupSection` (toggle + chips horizontais para modais de importação). **Props-chave:** `isShared`, `onToggleShared`, `selectedGroup`, `sharedGroupId`, `onSelectGroup`, `groupMembers`, `selectedMemberId`, `onSelectMember`, `txDateMs`, `hasGroupError?`. **Usado em:** `addTransaction.tsx`, `editTransaction.tsx`, `ImportEditModal.tsx`, `EditItemModal.tsx`. **Não recriar:** Nunca duplicar toggle + seletor de grupo/membro em telas ou modais de transação.
- `SharedMemberSelector.tsx`: **O que faz:** Pills de seleção do pagador filtradas pelos membros ativos na data da transação (`isMemberActiveAt`). **Props-chave:** `members`, `selectedMemberId`, `txDateMs`, `onSelectMember`, `label?`, `compact?`. **Usado em:** `SharedExpenseSection`. **Não recriar:** Não filtrar `archivedAt` nem montar pills de membro inline.
- `SharedTransactionBadge.tsx`: **O que faz:** Exporta `SharedTransactionBadge` (badge "Rateio" + pagador para itens da listagem) e `SharedMemberDetailRow` (linha de pagador nos detalhes da transação). **Props-chave:** `groupName`, `groupColor`, `memberName?`, `memberColor?`. **Usado em:** `TransactionItem.tsx`, `TransactionDetailsModal.tsx`. **Não recriar:** Não renderizar badge de rateio inline em itens de transação.

## Modais e Subcomponentes

- `ManageMemberPercentagesModal.tsx`: **O que faz:** Modal (`ModalShell`) para ajustar porcentagens (`100%`), dividir igualmente, editar alias/cor, adicionar e arquivar membros. **Props-chave:** `visible`, `groupName`, `members`, `onClose`, `onSavePercentages`, `onAddMember`, `onUpdateMemberDetails`, `onArchiveMember`. **Usado em:** `DetailModals`.
- `MemberPercentageRow.tsx`: **O que faz:** Linha de participante ativo com input de `%`, edição inline de nome/cor e botão de arquivar. **Props-chave:** `member`, `percentageText`, `isEditing`, `onChangePercentage`, `onStartEdit`, `onSaveEdit`, `onArchive`. **Usado em:** `ManageMemberPercentagesModal`.
- `AddMemberForm.tsx`: **O que faz:** Formulário expansível para adicionar novo participante no modal de porcentagens. **Props-chave:** `visible`, `name`, `color`, `onChangeName`, `onChangeColor`, `onSubmit`, `onCancel`. **Usado em:** `ManageMemberPercentagesModal`.
- `PercentageTotalBar.tsx`: **O que faz:** Barra de soma total (`100%`) e botão animado "Dividir igualmente". **Props-chave:** `total`, `isValid`, `onEqualize`. **Usado em:** `ManageMemberPercentagesModal`.
- `SharedSettlementLinkModal.tsx`: **O que faz:** Modal (`ModalShell` + `MonthNavigator` + `PaginatedList`) para vincular o rateio do grupo a uma transação recorrente existente. **Props-chave:** `visible`, `groupId`, `currentLink`, `onClose`, `onSelectRecurring`, `onUnlink`. **Usado em:** `DetailModals`.
- `RecurringCandidateItem.tsx`: **O que faz:** Linha selecionável de transação recorrente candidata ao vínculo. **Props-chave:** `transaction`, `isSelected`, `onSelect`. **Usado em:** `SharedSettlementLinkModal`.
- `CurrentLinkBanner.tsx`: **O que faz:** Banner exibindo vínculo manual ativo com botão para desvincular. **Props-chave:** `linkedDescription`, `onUnlink`. **Usado em:** `SharedSettlementLinkModal`.
- `LinkedSharedTransactionsCard.tsx`: **O que faz:** Card paginado exibido em `TransactionDetailsModal` quando a transação é consolidada de um grupo. **Props-chave:** `groupId`, `periodKey`. **Usado em:** `TransactionDetailsModal`.
- `LinkedTransactionRow.tsx` / `LinkedTransfersList.tsx`: **O que faz:** Linha de conta compartilhada e resumo de transferências do mês. **Usado em:** `LinkedSharedTransactionsCard`.
- `ExportSharedExcelModal.tsx` + `YearRangeSelector.tsx`: **O que faz:** Modal (`ModalShell`) e steppers de intervalo de anos (`De` / `Até`) para exportação `.xlsx`. **Props-chave:** `visible`, `minYear`, `maxYear`, `loading`, `onClose`, `onExport`. **Usado em:** `DetailModals`.

## Formulários (`components/sharedGroups/form/`)

- `GroupPreviewHeader.tsx`: **O que faz:** Preview do ícone, nome e contagem de participantes. **Props-chave:** `name`, `icon`, `color`, `participantCount?`. **Usado em:** `sharedGroupCreate.tsx`, `sharedGroupEdit.tsx`.
- `MemberEditorCard.tsx`: **O que faz:** Card editável de participante (avatar, alias/nome, seletor de cor e badge de `%`). **Props-chave:** `title`, `subtitle`, `color`, `icon`, `name`, `onChangeName`, `onChangeColor`, `colorOpen`, `onToggleColor`, `percentage?`, `hasError?`, `onRemove?`. **Usado em:** `DraftParticipantsList`, `OwnerProfileField`. **Não recriar:** Não duplicar card de edição de participante/dono.
- `DraftParticipantsList.tsx`: **O que faz:** Seção "Participantes" da criação de grupo (dono + rascunhos + botão adicionar). **Props-chave:** `ownerAlias`, `ownerColor`, `drafts`, `previewSplits`, `expandedColorId`, `showMembersError`, callbacks. **Usado em:** `sharedGroupCreate.tsx`.
- `OwnerProfileField.tsx`: **O que faz:** Seção "Seu perfil no grupo" (alias e cor do dono) na edição. **Props-chave:** `alias`, `color`, `onChangeAlias`, `onChangeColor`. **Usado em:** `sharedGroupEdit.tsx`.
- `GroupDefaultsFields.tsx`: **O que faz:** Seletores opcionais de Categoria padrão e Conta padrão usando `SelectorField`. **Props-chave:** `category`, `account`, `onChangeCategory`, `onChangeAccount`. **Usado em:** `sharedGroupCreate.tsx`, `sharedGroupEdit.tsx`. **Não recriar:** Não montar seletores de categoria/conta padrão fora deste componente.
- `GroupAppearanceFields.tsx`: **O que faz:** Seletores de Cor e Ícone do grupo (`ColorPickerCarousel` + `IconPickerGrid`). **Props-chave:** `color`, `icon`, `onChangeColor`, `onChangeIcon`. **Usado em:** `sharedGroupCreate.tsx`, `sharedGroupEdit.tsx`.

## Detalhe do Grupo (`components/sharedGroups/detail/`)

- `SharedGroupDetailState.tsx`: **O que faz:** Estados de carregamento (`Loading`) e grupo não encontrado. **Props-chave:** `mode: 'loading' | 'not-found'`, `onBack`. **Usado em:** `sharedGroupDetail.tsx`.
- `DetailHeaderActions.tsx`: **O que faz:** Botões de exportar Excel e editar no cabeçalho. **Props-chave:** `onExport`, `onEdit`. **Usado em:** `sharedGroupDetail.tsx`.
- `MonthlySummaryCard.tsx`: **O que faz:** Resumo mensal do grupo (`StatCard`s de total e sua cota) + `RecurringLinkSection`. **Props-chave:** `totalAmount`, `ownerQuotaAmount`, `consolidatedTransaction`, `hasManualLink`, callbacks. **Usado em:** `sharedGroupDetail.tsx`.
- `RecurringLinkSection.tsx`: **O que faz:** Status da transação consolidada na listagem principal e ação de vincular/desvincular recorrência. **Props-chave:** `consolidatedTransaction`, `hasManualLink`, `onOpenLinkModal`, `onUnlink`, `onOpenConsolidated`. **Usado em:** `MonthlySummaryCard`.
- `MemberBalancesCard.tsx`: **O que faz:** Lista de participantes com percentual, pago, cota e saldo líquido + botão "Gerenciar". **Props-chave:** `memberSummaries`, `onOpenManageMembers`. **Usado em:** `sharedGroupDetail.tsx`.
- `SettlementTransfersCard.tsx`: **O que faz:** Lista "Para quem enviar neste mês" com as transferências calculadas. **Props-chave:** `transfers`. **Usado em:** `sharedGroupDetail.tsx`.
- `DetailModals.tsx`: **O que faz:** Agrupador dos modais da tela de detalhe (`ManageMemberPercentagesModal`, `SharedSettlementLinkModal`, `ExportSharedExcelModal`, `TransactionDetailsModal`). **Usado em:** `sharedGroupDetail.tsx`.
