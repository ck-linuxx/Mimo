import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ScreenWrapper } from 'components/ScreenWrapper';
import { ActionButton } from 'components/ActionButton';
import { MonthCalendar } from 'components/calendar/MonthCalendar';
import { TopSpendingDays } from 'components/calendar/TopSpendingDays';
import { DayEvents } from 'components/calendar/DayEvents';
import { useCalendarTransactions } from 'hooks/transactions/useCalendarTransactions';
import { useSettings } from 'hooks/useSettings';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';
import { getTopSpendingDays, groupTransactionsByDay, makeDayKey } from 'utils/calendar';

function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export default function TransactionsCalendarScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;
  const { askForReceipt } = useSettings();
  const { contentMaxWidth, formMaxWidth, isNotebookMode, isTablet } = useBreakpoint();

  const today = new Date();
  const todayKey = makeDayKey(today.getFullYear(), today.getMonth(), today.getDate());

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const { data, refetch } = useCalendarTransactions(year, month);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const byDay = useMemo(() => groupTransactionsByDay(data), [data]);
  const markedDays = useMemo(() => new Set(byDay.keys()), [byDay]);

  const topDays = useMemo(() => getTopSpendingDays(byDay, 3), [byDay]);

  const handleChangeMonth = (direction: 'prev' | 'next') => {
    const d = new Date(year, month + (direction === 'prev' ? -1 : 1), 1);
    const ny = d.getFullYear();
    const nm = d.getMonth();
    setYear(ny);
    setMonth(nm);
    const isCurrent = ny === today.getFullYear() && nm === today.getMonth();
    setSelectedKey(isCurrent ? todayKey : makeDayKey(ny, nm, 1));
  };

  const topSpending = (
    <TopSpendingDays
      days={topDays}
      selectedKey={selectedKey}
      onSelect={setSelectedKey}
      large={isTablet}
    />
  );

  const calendar = (
    <MonthCalendar
      year={year}
      month={month}
      selectedKey={selectedKey}
      markedDays={markedDays}
      onSelect={setSelectedKey}
      onChangeMonth={handleChangeMonth}
      large={isTablet}
    />
  );

  const events = (
    <DayEvents
      date={parseDayKey(selectedKey)}
      summary={byDay.get(selectedKey)}
      askForReceipt={askForReceipt}
      onStatusChanged={refetch}
    />
  );

  return (
    <ScreenWrapper
      style={{ backgroundColor: colors.background }}
      maxWidth={isNotebookMode ? (contentMaxWidth ?? 1200) : (formMaxWidth ?? 720)}>
      <View className="flex-row items-center px-5 py-4">
        <ActionButton icon="arrow-left" onPress={() => router.back()} />
        <View className="flex-1 items-center">
          <Text className="text-xl font-bold text-light-text-primary dark:text-dark-text-primary">
            Calendário
          </Text>
        </View>
        <View className="w-10" />
      </View>

      {isNotebookMode ? (
        <View className="flex-1 gap-6 px-6 pb-6">
          {topSpending}
          <View className="flex-1 flex-row gap-6">
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              {calendar}
            </ScrollView>
            <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
              {events}
            </ScrollView>
          </View>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: isTablet ? 24 : 16, paddingBottom: 40, gap: 16 }}>
          {topSpending}
          {calendar}
          {events}
        </ScrollView>
      )}
    </ScreenWrapper>
  );
}
