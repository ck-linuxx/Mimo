import React, { useCallback } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { EntitySelector } from 'components/EntitySelector';
import { SharedGroupSelectItem } from 'components/sharedGroups/SharedGroupSelectItem';
import {
  useSharedGroups,
  type SharedGroupOverviewItem,
} from 'hooks/sharedGroups/useSharedGroups';
import { consumeSelectionCallback } from 'utils/selectionStore';
import type { SharedGroup } from 'types';

/**
 * Full-screen selector for choosing a shared group in transaction create/edit forms.
 */
export default function SharedGroupSelectScreen() {
  const router = useRouter();
  const { selectedId } = useLocalSearchParams<{ selectedId?: string }>();

  const { data: items, loading, refetch } = useSharedGroups();

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const handleSelect = useCallback(
    (item: SharedGroupOverviewItem) => {
      const cb = consumeSelectionCallback<SharedGroup>('sharedGroup');
      cb?.(item.group);
      router.back();
    },
    [router]
  );

  const handleAdd = useCallback(() => {
    router.push('/(stack)/sharedGroupCreate');
  }, [router]);

  return (
    <EntitySelector<SharedGroupOverviewItem>
      title="Grupo Compartilhado"
      items={items}
      loading={loading}
      selectedId={selectedId}
      keyExtractor={(item) => item.group.id}
      searchFilter={(item, query) =>
        item.group.name.toLowerCase().includes(query.toLowerCase())
      }
      onSelect={handleSelect}
      onAdd={handleAdd}
      emptyText="Nenhum grupo compartilhado encontrado"
      searchPlaceholder="Buscar grupo..."
      renderItem={(item, isSelected) => (
        <SharedGroupSelectItem item={item} isSelected={isSelected} />
      )}
    />
  );
}
