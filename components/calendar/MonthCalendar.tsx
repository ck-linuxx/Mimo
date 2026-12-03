import React, { useCallback, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { ActionButton } from 'components/ActionButton';
import { SPRING_BOUNCE } from 'constants/animations';
import { MONTH_NAMES } from 'utils/billingCycle';
import { WEEKDAY_LETTERS, buildMonthGrid, makeDayKey } from 'utils/calendar';

interface MonthCalendarProps {
  year: number;
  month: number;
  selectedKey: string | null;
  markedDays: Set<string>;
  onSelect: (dayKey: string) => void;
  onChangeMonth: (direction: 'prev' | 'next') => void;
  large?: boolean;
}

interface DayCellProps {
  day: number;
  dayKey: string;
  isSunday: boolean;
  isToday: boolean;
  isSelected: boolean;
  hasEvents: boolean;
  onSelect: (dayKey: string) => void;
  large: boolean;
}

function DayCell({
  day,
  dayKey,
  isSunday,
  isToday,
  isSelected,
  hasEvents,
  onSelect,
  large,
}: DayCellProps) {
  const scale = useSharedValue(1);
  const outline = useSharedValue(isSelected ? 1 : 0);

  useEffect(() => {
    outline.value = withSpring(isSelected ? 1 : 0, SPRING_BOUNCE);
  }, [isSelected, outline]);

  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const outlineStyle = useAnimatedStyle(() => ({
    opacity: outline.value,
    transform: [{ scale: 0.9 + 0.1 * outline.value }],
  }));

  const handlePressIn = useCallback(() => {
    scale.value = withSpring(0.92, SPRING_BOUNCE);
  }, [scale]);
  const handlePressOut = useCallback(() => {
    scale.value = withSpring(1, SPRING_BOUNCE);
  }, [scale]);

  const textColor = isSunday
    ? 'text-light-expense-color dark:text-dark-expense-color'
    : 'text-light-text-primary dark:text-dark-text-primary';

  return (
    <Pressable
      className="w-[14.2857%] p-0.5"
      onPress={() => onSelect(dayKey)}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}>
      <Animated.View
        className={`${large ? 'h-20' : 'h-14'} items-center justify-center rounded-xl`}
        style={scaleStyle}>
        <Animated.View
          pointerEvents="none"
          className="absolute inset-0 rounded-xl border-2 border-light-primary-gold dark:border-dark-primary-gold"
          style={outlineStyle}
        />
        <View
          className={`${large ? 'h-11 w-11' : 'h-8 w-8'} items-center justify-center rounded-full ${
            isToday ? 'border border-light-primary-gold dark:border-dark-primary-gold' : ''
          }`}>
          <Text className={`${large ? 'text-lg' : 'text-sm'} font-semibold ${textColor}`}>
            {day}
          </Text>
        </View>
        <View
          className={`mt-0.5 h-[3px] ${large ? 'w-6' : 'w-4'} rounded-full ${
            hasEvents ? 'bg-light-primary-gold dark:bg-dark-primary-gold' : 'bg-transparent'
          }`}
        />
      </Animated.View>
    </Pressable>
  );
}

export function MonthCalendar({
  year,
  month,
  selectedKey,
  markedDays,
  onSelect,
  onChangeMonth,
  large = false,
}: MonthCalendarProps) {
  const weeks = buildMonthGrid(year, month);
  const now = new Date();
  const todayKey = makeDayKey(now.getFullYear(), now.getMonth(), now.getDate());

  return (
    <View
      className={`rounded-2xl border border-light-border-color bg-light-card-background ${large ? 'p-5' : 'p-3'} dark:border-dark-border-color dark:bg-dark-card-background`}>
      <View className="mb-3 flex-row items-center">
        <ActionButton icon="chevron-left" onPress={() => onChangeMonth('prev')} />
        <View className="flex-1 items-center">
          <Text
            className={`${large ? 'text-2xl' : 'text-lg'} font-bold text-light-text-primary dark:text-dark-text-primary`}>
            {MONTH_NAMES[month]}
          </Text>
          <Text className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
            {year}
          </Text>
        </View>
        <ActionButton icon="chevron-right" onPress={() => onChangeMonth('next')} />
      </View>

      <View className="mb-1 flex-row">
        {WEEKDAY_LETTERS.map((letter, i) => (
          <View key={i} className="w-[14.2857%] items-center py-1">
            <Text
              className={`${large ? 'text-sm' : 'text-xs'} font-semibold ${
                i === 0
                  ? 'text-light-expense-color dark:text-dark-expense-color'
                  : 'text-light-text-secondary dark:text-dark-text-secondary'
              }`}>
              {letter}
            </Text>
          </View>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} className="flex-row">
          {week.map((day, di) => {
            if (day === null) return <View key={di} className="w-[14.2857%]" />;
            const dayKey = makeDayKey(year, month, day);
            return (
              <DayCell
                key={dayKey}
                day={day}
                dayKey={dayKey}
                isSunday={di === 0}
                isToday={dayKey === todayKey}
                isSelected={dayKey === selectedKey}
                hasEvents={markedDays.has(dayKey)}
                onSelect={onSelect}
                large={large}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
