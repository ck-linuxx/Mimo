import React, { useEffect } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SPRING_MODAL } from 'constants/animations';
import { useBreakpoint } from 'hooks/useBreakpoint';
import { ActionButton } from 'components/ActionButton';

export interface ModalShellProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Disables backdrop/close-button dismissal while an async action is running. */
  disabled?: boolean;
  /** `'center'` always centers; `'responsive'` uses bottom-sheet on phone and centered dialog on tablet. */
  layout?: 'center' | 'responsive';
  /** Maximum card width when centered (defaults to `420` for `'center'`, `540`/`640` for `'responsive'`). */
  maxWidth?: number;
  maxHeight?: `${number}%` | number;
  /** Optional accessibility label for the close button. */
  closeAccessibilityLabel?: string;
  /** Optional content rendered below the header inside the modal card. */
  children: React.ReactNode;
}

/**
 * Reusable animated modal container with backdrop dismissal, title/subtitle header,
 * and `SPRING_MODAL` entrance physics.
 */
export function ModalShell({
  visible,
  onClose,
  title,
  subtitle,
  disabled = false,
  layout = 'center',
  maxWidth,
  maxHeight,
  closeAccessibilityLabel = 'Fechar modal',
  children,
}: ModalShellProps) {
  const { isTablet, isNotebookMode } = useBreakpoint();
  const isCentered = layout === 'center' || isTablet;

  const scaleAnim = useSharedValue(0.95);

  useEffect(() => {
    if (visible) {
      scaleAnim.set(0.95);
      scaleAnim.set(withSpring(1, SPRING_MODAL));
    }
  }, [visible, scaleAnim]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleAnim.value }],
  }));

  if (!visible) return null;

  const resolvedMaxWidth =
    maxWidth ?? (layout === 'center' ? 420 : isNotebookMode ? 640 : 540);

  const cardClass = isCentered
    ? 'w-full rounded-3xl border border-light-border-color bg-light-background p-5 dark:border-dark-border-color dark:bg-dark-background'
    : 'w-full rounded-t-3xl bg-light-background p-5 dark:bg-dark-background';

  const handleClose = () => {
    if (!disabled) onClose();
  };

  const content = (
    <View
      className={
        isCentered
          ? 'flex-1 items-center justify-center bg-black/60 px-5'
          : 'flex-1 justify-end bg-black/60'
      }>
      <Pressable className="absolute inset-0" onPress={handleClose} />

      <Animated.View
        className={cardClass}
        style={[
          {
            maxWidth: isCentered ? resolvedMaxWidth : undefined,
            maxHeight,
          },
          isCentered ? cardAnimStyle : undefined,
        ]}>
        <View className="mb-3.5 flex-row items-center justify-between">
          <View className="mr-3 flex-1">
            <Text className="text-lg font-bold text-light-text-primary dark:text-dark-text-primary">
              {title}
            </Text>
            {subtitle ? (
              <Text
                className="mt-0.5 text-xs text-light-text-secondary dark:text-dark-text-secondary"
                numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <ActionButton
            icon="x"
            iconSize={18}
            onPress={handleClose}
            disabled={disabled}
            accessibilityLabel={closeAccessibilityLabel}
          />
        </View>

        {children}
      </Animated.View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isCentered ? 'fade' : 'slide'}
      onRequestClose={handleClose}>
      {layout === 'responsive' ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1">
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </Modal>
  );
}
