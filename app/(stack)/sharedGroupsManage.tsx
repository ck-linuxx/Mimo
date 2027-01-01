import React, { useCallback } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { ActionButton } from 'components/ActionButton';
import { CustomAlert } from 'components/CustomAlert';
import { Loading } from 'components/Loading';
import { SharedGroupCard } from 'components/sharedGroups/SharedGroupCard';
import { SharedGroupsEmptyState } from 'components/sharedGroups/SharedGroupsEmptyState';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { useArchiveSharedGroup } from 'hooks/sharedGroups/useArchiveSharedGroup';
import { useSharedGroups } from 'hooks/sharedGroups/useSharedGroups';

/**
 * Stack screen listing all shared expense groups and providing quick creation access.
 */
export default function SharedGroupsManageScreen() {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const router = useRouter();
  const { formMaxWidth } = useBreakpoint();

  const { data, loading, error, refetch } = useSharedGroups();

  const { alertConfig, visible, hideAlert, showDestructive, showError, showSuccess } =
    useCustomAlert();

  const { confirmArchiveGroup } = useArchiveSharedGroup({
    showDestructive,
    showSuccess,
    showError,
    onArchived: refetch,
  });

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  return (
    <ScreenWrapper style={{ backgroundColor: colors.background }} maxWidth={formMaxWidth ?? 720}>
      <ScreenHeader
        title="Despesas Compartilhadas"
        onBack={() => router.back()}
        rightActionCount={1}
        rightActions={
          <ActionButton icon="plus" onPress={() => router.push('/(stack)/sharedGroupCreate')} />
        }
      />

      {loading && (
        <View className="flex-1 items-center justify-center">
          <Loading message="Carregando grupos..." size="medium" />
        </View>
      )}

      {!loading && error && (
        <View className="flex-1 items-center justify-center px-8">
          <Feather name="alert-circle" size={40} color={colors.expenseColor} />
          <Text className="mt-4 text-center text-base text-light-text-secondary dark:text-dark-text-secondary">
            {error}
          </Text>
        </View>
      )}

      {!loading && !error && (
        <FlatList
          data={data}
          keyExtractor={(item) => item.group.id}
          showsVerticalScrollIndicator={false}
          className="flex-1 px-5"
          contentContainerStyle={{ paddingTop: 4, paddingBottom: 32 }}
          renderItem={({ item }) => (
            <SharedGroupCard
              item={item}
              onPress={() => router.push(`/(stack)/sharedGroupDetail?id=${item.group.id}`)}
              onArchive={() => confirmArchiveGroup(item.group.id, item.group.name)}
            />
          )}
          ListEmptyComponent={
            <SharedGroupsEmptyState onCreate={() => router.push('/(stack)/sharedGroupCreate')} />
          }
        />
      )}

      <CustomAlert
        visible={visible}
        type={alertConfig?.type}
        title={alertConfig?.title ?? ''}
        message={alertConfig?.message}
        buttons={alertConfig?.buttons}
        autoClose={alertConfig?.autoClose}
        onClose={hideAlert}
      />
    </ScreenWrapper>
  );
}
