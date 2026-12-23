import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors } from 'themes/colors';
import { useTheme } from 'themes';
import { ActionButton } from 'components/ActionButton';
import { Skeleton } from 'components/Skeleton';

interface PaginatedListProps<T> {
  data: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
  /**
   * When true, displays the rows-per-page selector.
   * @default true
   */
  enableRowsCount?: boolean;
  /**
   * When true, displays the page navigation controls (previous/next).
   * @default true
   */
  enablePagination?: boolean;
  /** Available options in the rows selector. @default [3, 5, 10] */
  pageSizeOptions?: number[];
  /** Feather icon name for the empty state */
  emptyIcon?: React.ComponentProps<typeof Feather>['name'];
  emptyText?: string;
  emptySubtext?: string;
  ListHeaderComponent?: React.ReactNode;
  /** When true, replaces the entire card with an animated skeleton. */
  isLoading?: boolean;
  /**
   * Estimated height of each item in dp used to compute the fixed minHeight
   * of the list area. Prevents the card from resizing between pages.
   * @default 77
   */
  estimatedItemHeight?: number;
}

export function PaginatedList<T>({
  data,
  totalCount,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  renderItem,
  enableRowsCount = true,
  enablePagination = true,
  pageSizeOptions = [3, 5, 10],
  emptyIcon = 'inbox',
  emptyText = 'Nenhum item encontrado',
  emptySubtext,
  ListHeaderComponent,
  isLoading = false,
  estimatedItemHeight = 77,
}: PaginatedListProps<T>) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentDisplay = page + 1;
  const pageIndicator = `${currentDisplay} – ${totalPages}`;
  const listMinHeight = pageSize * estimatedItemHeight;

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownOpacity = useSharedValue(0);
  const dropdownScale = useSharedValue(0.92);

  const dropdownAnimStyle = useAnimatedStyle(() => ({
    opacity: dropdownOpacity.value,
    transform: [{ scale: dropdownScale.value }],
  }));

  useEffect(() => {
    dropdownOpacity.value = withTiming(dropdownOpen ? 1 : 0, { duration: 150 });
    dropdownScale.value = withTiming(dropdownOpen ? 1 : 0.92, { duration: 150 });
  }, [dropdownOpen, dropdownOpacity, dropdownScale]);

  const handleSelectPageSize = (size: number) => {
    setDropdownOpen(false);
    if (size !== pageSize) {
      onPageSizeChange(size);
      onPageChange(0);
    }
  };

  const contentOpacity = useSharedValue(1);
  const prevPage = useRef(page);

  useEffect(() => {
    if (prevPage.current !== page) {
      prevPage.current = page;
      contentOpacity.value = withTiming(0, { duration: 100 }, () => {
        contentOpacity.value = withTiming(1, { duration: 180 });
      });
    }
  }, [page, contentOpacity]);

  const contentAnimStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
  }));

  const showFooter = enableRowsCount || enablePagination;
  const skeletonHeight = listMinHeight + 45;

  if (isLoading) {
    return (
      <View>
        {ListHeaderComponent}
        <Skeleton height={skeletonHeight} borderRadius={16} />
      </View>
    );
  }

  return (
    <View>
      {ListHeaderComponent}

      <View className="bg-light-card-background dark:bg-dark-card-background rounded-2xl">

        {data.length === 0 ? (
          <View style={{ minHeight: listMinHeight }} className="items-center justify-center p-6">
            <Feather name={emptyIcon} size={48} color={colors.textSecondary} />
            <Text className="text-light-text-secondary dark:text-dark-text-secondary text-center mt-3 text-base font-medium">
              {emptyText}
            </Text>
            {emptySubtext ? (
              <Text className="text-light-text-secondary dark:text-dark-text-secondary text-center text-sm mt-1 opacity-75">
                {emptySubtext}
              </Text>
            ) : null}
          </View>
        ) : (
          <Animated.View
            style={[
              contentAnimStyle,
              {
                minHeight: listMinHeight,
                overflow: 'hidden',
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
              },
            ]}
          >
            {data.map((item, index) => (
              <React.Fragment key={index}>
                {renderItem(item, index)}
                {index < data.length - 1 && (
                  <View
                    style={{
                      height: 1,
                      backgroundColor: colors.borderColor,
                      marginHorizontal: 16,
                    }}
                  />
                )}
              </React.Fragment>
            ))}
          </Animated.View>
        )}

        {showFooter && (
          <View
            className="flex-row items-center justify-between px-4 py-3 border-t border-light-border-color dark:border-dark-border-color"
            style={{ zIndex: 10 }}
          >
            {enableRowsCount ? (
              <View style={{ zIndex: 200 }}>
                <View className="flex-row items-center gap-2">
                  <Text className="text-light-text-secondary dark:text-dark-text-secondary text-xs">
                    Qtd. de linhas
                  </Text>
                  <TouchableOpacity
                    onPress={() => setDropdownOpen((v) => !v)}
                    activeOpacity={0.7}
                    className="flex-row items-center gap-1 bg-light-icon-background dark:bg-dark-icon-background rounded-lg px-3 py-1.5"
                  >
                    <Text className="text-light-text-primary dark:text-dark-text-primary text-sm font-semibold">
                      {pageSize}
                    </Text>
                    <Feather
                      name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>

                <Animated.View
                  pointerEvents={dropdownOpen ? 'auto' : 'none'}
                  style={[
                    dropdownAnimStyle,
                    {
                      position: 'absolute',
                      bottom: 44,
                      left: 0,
                      minWidth: 80,
                      zIndex: 300,
                      elevation: 12,
                      shadowColor: '#000',
                      shadowOffset: { width: 0, height: -2 },
                      shadowOpacity: 0.2,
                      shadowRadius: 8,
                    },
                  ]}
                  className="bg-light-card-background dark:bg-dark-card-background border border-light-border-color dark:border-dark-border-color rounded-xl overflow-hidden"
                >
                  {pageSizeOptions.map((option) => {
                    const isActive = option === pageSize;
                    return (
                      <TouchableOpacity
                        key={option}
                        onPress={() => handleSelectPageSize(option)}
                        activeOpacity={0.7}
                        className={`flex-row items-center justify-between px-4 py-2.5 ${isActive ? 'bg-light-primary-gold/20 dark:bg-dark-primary-gold/20' : ''}`}
                      >
                        <Text
                          className={`text-sm font-medium ${isActive ? 'text-light-primary-gold dark:text-dark-primary-gold' : 'text-light-text-primary dark:text-dark-text-primary'}`}
                        >
                          {option}
                        </Text>
                        {isActive && (
                          <Feather name="check" size={14} color={colors.primaryGold} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </Animated.View>
              </View>
            ) : (
              <View />
            )}

            {enablePagination && (
              <View className="flex-row items-center gap-2">
                <ActionButton
                  icon="chevron-left"
                  onPress={() => onPageChange(page - 1)}
                  disabled={page === 0}
                  iconSize={18}
                />
                <View className="px-2">
                  <Text className="text-light-text-secondary dark:text-dark-text-secondary text-sm font-semibold">
                    {pageIndicator}
                  </Text>
                </View>
                <ActionButton
                  icon="chevron-right"
                  onPress={() => onPageChange(page + 1)}
                  disabled={page >= totalPages - 1}
                  iconSize={18}
                />
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );
}
