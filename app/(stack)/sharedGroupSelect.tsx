import React, { useCallback } from 'react';
import { Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { darkColors, lightColors, useTheme } from 'themes';
import { EntitySelector } from 'components/EntitySelector';
import {
  useSharedGroups,
  type SharedGroupOverviewItem,
} from 'hooks/sharedGroups/useSharedGroups';
import { consumeSelectionCallback } from 'utils/selectionStore';
import { formatCurrency } from 'utils/formatCurrency';
import { getMemberDisplayName } from 'utils/sharedGroups/sharedCalculations';
import type { SharedGroup } from 'types';

/**
 * Full-screen selector for choosing a shared group in transaction create/edit forms.
 */
export default function SharedGroupSelectScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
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
      renderItem={(item, isSelected) => {
        const color = item.group.color ?? colors.primaryGold;
        const iconName = (item.group.icon ??
          'users') as React.ComponentProps<typeof Feather>['name'];

        return (
          <View className="p-4">
            <View className="flex-row items-center gap-3">
              <View
                className="h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: color + '25' }}>
                <Feather name={iconName} size={18} color={color} />
              </View>
              <View className="flex-1">
                <Text
                  className="text-base font-semibold text-light-text-primary dark:text-dark-text-primary"
                  numberOfLines={1}>
                  {item.group.name}
                </Text>
                <Text className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                  {item.activeMembers.length} pessoas · Mês atual:{' '}
                  {formatCurrency(item.currentMonthTotal)}
                </Text>
              </View>
              {isSelected && (
                <Feather name="check" size={18} color={colors.primaryGold} />
              )}
            </View>

            <View className="mt-2.5 flex-row flex-wrap gap-1.5">
              {item.activeMembers.map((m) => (
                <View
                  key={m.id}
                  className="flex-row items-center gap-1 rounded-full px-2 py-0.5"
                  style={{ backgroundColor: m.color + '20' }}>
                  <View
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: m.color }}
                  />
                  <Text
                    className="text-[11px] font-semibold"
                    style={{ color: m.color }}>
                    {getMemberDisplayName(m, 'app')}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        );
      }}
    />
  );
}
