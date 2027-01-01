import React, { useCallback } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ScreenHeader } from 'components/ScreenHeader';
import { ActionButton } from 'components/ActionButton';
import { CustomAlert } from 'components/CustomAlert';
import { Loading } from 'components/Loading';
import { SharedGroupCard } from 'components/sharedGroups/SharedGroupCard';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { useCustomAlert } from 'hooks/useCustomAlert';
import { useSharedGroups, type SharedGroupOverviewItem } from 'hooks/sharedGroups/useSharedGroups';
import { archiveSharedGroup } from 'services/sharedGroups/sharedGroupService';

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

  const handleArchive = useCallback(
    (item: SharedGroupOverviewItem) => {
      showDestructive(
        'Arquivar grupo?',
        `Deseja arquivar "${item.group.name}"?\n\nTodo o histórico é preservado, o grupo sai das listagens ativas e as cobranças consolidadas futuras automáticas passam para canceladas (recorrências manuais são apenas desvinculadas).`,
        () => {
          try {
            archiveSharedGroup(item.group.id);
            refetch();
            showSuccess('Grupo arquivado!', undefined, 1100);
          } catch (e) {
            showError('Erro ao arquivar', e instanceof Error ? e.message : 'Erro inesperado');
          }
        },
        undefined,
        'Arquivar'
      );
    },
    [refetch, showDestructive, showError, showSuccess]
  );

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
              onArchive={() => handleArchive(item)}
            />
          )}
          ListEmptyComponent={
            <View className="items-center justify-center py-20">
              <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-light-icon-background dark:bg-dark-icon-background">
                <Feather name="users" size={28} color={colors.textSecondary} />
              </View>
              <Text className="text-lg font-medium text-light-text-secondary dark:text-dark-text-secondary">
                Nenhum grupo criado
              </Text>
              <Text className="mt-1 px-6 text-center text-sm text-light-text-secondary opacity-75 dark:text-dark-text-secondary">
                Crie um grupo para dividir despesas e acompanhar quem pagou a mais
              </Text>
              <TouchableOpacity
                className="mt-5 rounded-2xl bg-light-primary-gold px-6 py-3 dark:bg-dark-primary-gold"
                onPress={() => router.push('/(stack)/sharedGroupCreate')}
                activeOpacity={0.8}>
                <Text className="text-base font-bold text-light-primary-gold-contrast dark:text-dark-primary-gold-contrast">
                  Criar primeiro grupo
                </Text>
              </TouchableOpacity>
            </View>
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
