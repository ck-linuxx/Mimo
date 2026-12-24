import React from 'react';
import { ActivityIndicator, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import type { Attachment } from 'types';

interface TransactionAttachmentsSectionProps {
  isPaid: boolean;
  receipt: Attachment | null;
  annexes: Attachment[];
  loadingAttachments: boolean;
  loadingAnnexes: boolean;
  hasBottomMargin?: boolean;
  onSelectAttachment: (attachment: Attachment) => void;
}

/**
 * Renders the receipt card (when paid) and general annexes gallery for TransactionDetailsModal.
 */
export function TransactionAttachmentsSection({
  isPaid,
  receipt,
  annexes,
  loadingAttachments,
  loadingAnnexes,
  hasBottomMargin = false,
  onSelectAttachment,
}: TransactionAttachmentsSectionProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  return (
    <>
      {isPaid && (
        <View className="mb-4 rounded-2xl bg-light-card-background p-4 dark:bg-dark-card-background">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-xs font-bold uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary">
              Comprovante
            </Text>
            {receipt && (
              <View className="rounded-lg bg-light-income-color/20 px-2 py-1 dark:bg-dark-income-color/20">
                <Text className="text-[11px] font-semibold text-light-income-color dark:text-dark-income-color">
                  Anexado
                </Text>
              </View>
            )}
          </View>

          {loadingAttachments && (
            <View className="items-center py-6">
              <ActivityIndicator size="small" color={colors.primaryGold} />
            </View>
          )}

          {!loadingAttachments && receipt && (
            <TouchableOpacity
              onPress={() => onSelectAttachment(receipt)}
              activeOpacity={0.7}
              className="flex-row items-center rounded-xl bg-light-icon-background p-3 dark:bg-dark-icon-background">
              {receipt.fileType.startsWith('image/') ? (
                <Image
                  source={{ uri: `data:${receipt.fileType};base64,${receipt.data}` }}
                  className="h-14 w-14 rounded-[10px]"
                  resizeMode="cover"
                />
              ) : (
                <View className="h-14 w-14 items-center justify-center rounded-[10px] bg-light-expense-color/20 dark:bg-dark-expense-color/20">
                  <Feather name="file-text" size={24} color={colors.expenseColor} />
                </View>
              )}
              <View className="ml-3 flex-1">
                <Text className="font-semibold text-light-text-primary dark:text-dark-text-primary">
                  {receipt.title}
                </Text>
                <Text className="mt-1 text-xs text-light-primary-gold dark:text-dark-primary-gold">
                  Toque para visualizar
                </Text>
              </View>
              <View className="h-8 w-8 items-center justify-center rounded-full bg-light-primary-gold/20 dark:bg-dark-primary-gold/20">
                <Feather name="eye" size={14} color={colors.primaryGold} />
              </View>
            </TouchableOpacity>
          )}

          {!loadingAttachments && !receipt && (
            <View className="flex-row items-center rounded-xl bg-light-icon-background p-3 opacity-60 dark:bg-dark-icon-background">
              <View className="h-12 w-12 items-center justify-center rounded-[10px] bg-light-icon-background dark:bg-dark-icon-background">
                <Feather name="file-text" size={22} color={colors.textSecondary} />
              </View>
              <Text className="ml-3 text-light-text-secondary dark:text-dark-text-secondary">
                Nenhum comprovante
              </Text>
            </View>
          )}
        </View>
      )}

      <View
        className={
          hasBottomMargin
            ? 'mb-4 rounded-2xl bg-light-card-background p-4 dark:bg-dark-card-background'
            : 'rounded-2xl bg-light-card-background p-4 dark:bg-dark-card-background'
        }>
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary">
            Anexos
          </Text>
          {annexes.length > 0 && (
            <View className="rounded-lg bg-light-primary-gold/20 px-2 py-1 dark:bg-dark-primary-gold/20">
              <Text className="text-[11px] font-semibold text-light-primary-gold dark:text-dark-primary-gold">
                {annexes.length} {annexes.length === 1 ? 'arquivo' : 'arquivos'}
              </Text>
            </View>
          )}
        </View>

        {loadingAnnexes && (
          <View className="items-center py-6">
            <ActivityIndicator size="small" color={colors.primaryGold} />
          </View>
        )}

        {!loadingAnnexes && annexes.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-3">
              {annexes.map((attachment) => (
                <TouchableOpacity
                  key={attachment.id}
                  onPress={() => onSelectAttachment(attachment)}
                  activeOpacity={0.7}
                  className="w-[90px] overflow-hidden rounded-xl bg-light-icon-background dark:bg-dark-icon-background">
                  <View className="h-[72px] w-full items-center justify-center">
                    {attachment.fileType.startsWith('image/') ? (
                      <Image
                        source={{ uri: `data:${attachment.fileType};base64,${attachment.data}` }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <Feather name="file-text" size={28} color={colors.primaryGold} />
                    )}
                  </View>
                  <View className="p-2">
                    <Text
                      className="text-[11px] font-medium text-light-text-primary dark:text-dark-text-primary"
                      numberOfLines={1}>
                      {attachment.title}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {!loadingAnnexes && annexes.length === 0 && (
          <View className="flex-row items-center rounded-xl bg-light-icon-background p-3 opacity-60 dark:bg-dark-icon-background">
            <View className="h-12 w-12 items-center justify-center rounded-[10px] bg-light-icon-background dark:bg-dark-icon-background">
              <Feather name="paperclip" size={22} color={colors.textSecondary} />
            </View>
            <Text className="ml-3 text-light-text-secondary dark:text-dark-text-secondary">
              Nenhum anexo
            </Text>
          </View>
        )}
      </View>
    </>
  );
}
