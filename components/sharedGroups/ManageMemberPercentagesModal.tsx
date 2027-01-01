import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput as RNTextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { darkColors, lightColors, useTheme } from 'themes';
import { SPRING_BOUNCE, SPRING_MODAL } from 'constants/animations';
import { ActionButton } from 'components/ActionButton';
import { AppButton } from 'components/AppButton';
import { ColorPickerCarousel } from 'components/IconPickerGrid';
import type { SharedGroupMember } from 'types';
import { PRESET_COLORS } from 'utils/categoryConstants';
import {
  computeEqualPercentages,
  getMemberDisplayName,
  pickNextMemberColor,
  round2,
} from 'utils/sharedGroups/sharedCalculations';

interface ManageMemberPercentagesModalProps {
  visible: boolean;
  members: SharedGroupMember[];
  effectivePercentages?: Record<string, number>;
  onSavePercentages: (percentages: Record<string, number>) => void;
  onAddMember: (name: string, color: string) => void;
  onUpdateMemberDetails: (params: {
    memberId: string;
    name?: string;
    alias?: string | null;
    color?: string;
  }) => void;
  onArchiveMember: (member: SharedGroupMember) => void;
  onClose: () => void;
}

function buildInitialPctInputs(
  activeMembers: SharedGroupMember[],
  effectivePercentages?: Record<string, number>
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const m of activeMembers) {
    const pct = effectivePercentages?.[m.id] ?? m.percentage;
    next[m.id] = pct.toFixed(2).replace('.', ',');
  }
  return next;
}

/**
 * Modal for managing active member split percentages, adding new participants,
 * editing user alias/member names and individual colors, and archiving members.
 */
export function ManageMemberPercentagesModal({
  visible,
  members,
  effectivePercentages,
  onSavePercentages,
  onAddMember,
  onUpdateMemberDetails,
  onArchiveMember,
  onClose,
}: ManageMemberPercentagesModalProps) {
  const { theme } = useTheme();
  const colors = theme === 'dark' ? darkColors : lightColors;

  const activeMembers = useMemo(
    () => members.filter((m) => m.archivedAt == null),
    [members]
  );
  const archivedMembers = useMemo(
    () => members.filter((m) => m.archivedAt != null),
    [members]
  );

  const activeIdsKey = useMemo(
    () => activeMembers.map((m) => m.id).join('|'),
    [activeMembers]
  );

  const [lastActiveIdsKey, setLastActiveIdsKey] = useState(activeIdsKey);
  const [pctInputs, setPctInputs] = useState<Record<string, string>>(() =>
    buildInitialPctInputs(activeMembers, effectivePercentages)
  );
  const [editingMember, setEditingMember] = useState<SharedGroupMember | null>(null);
  const [editText, setEditText] = useState('');
  const [editColor, setEditColor] = useState<string>(PRESET_COLORS[2]);

  const [showAddRow, setShowAddRow] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberColor, setNewMemberColor] = useState<string>(() =>
    pickNextMemberColor(members.map((m) => m.color))
  );

  if (activeIdsKey !== lastActiveIdsKey) {
    setLastActiveIdsKey(activeIdsKey);
    setPctInputs(buildInitialPctInputs(activeMembers, effectivePercentages));
    setNewMemberColor(pickNextMemberColor(members.map((m) => m.color)));
  }

  const scaleAnim = useSharedValue(0.95);
  const equalBtnScale = useSharedValue(1);

  useEffect(() => {
    if (visible) {
      scaleAnim.set(withSpring(1, SPRING_MODAL));
    }
  }, [visible, scaleAnim]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleAnim.value }],
  }));

  const equalBtnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: equalBtnScale.value }],
  }));

  const parsePct = (raw: string | undefined): number => {
    if (!raw) return 0;
    const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
    const parsed = parseFloat(normalized);
    return Number.isNaN(parsed) ? 0 : round2(parsed);
  };

  const totalPct = useMemo(() => {
    let sum = 0;
    for (const m of activeMembers) {
      sum += parsePct(pctInputs[m.id]);
    }
    return round2(sum);
  }, [activeMembers, pctInputs]);

  const isTotalValid = Math.abs(totalPct - 100) <= 0.1;

  const handleEqualize = useCallback(() => {
    equalBtnScale.set(withSpring(0.95, SPRING_BOUNCE));
    setTimeout(() => {
      equalBtnScale.set(withSpring(1, SPRING_BOUNCE));
    }, 120);

    const owner = activeMembers.find((m) => m.isOwner);
    const equal = computeEqualPercentages(
      activeMembers.map((m) => m.id),
      owner?.id
    );
    const next: Record<string, string> = {};
    for (const m of activeMembers) {
      next[m.id] = (equal[m.id] ?? 0).toFixed(2).replace('.', ',');
    }
    setPctInputs(next);
  }, [activeMembers, equalBtnScale]);

  const handleStartEditMember = (member: SharedGroupMember) => {
    setEditingMember(member);
    setEditText(member.isOwner ? (member.alias ?? '') : member.name);
    setEditColor(member.color);
  };

  const commitCurrentEditingMember = () => {
    if (!editingMember) return;
    if (editingMember.isOwner) {
      onUpdateMemberDetails({
        memberId: editingMember.id,
        alias: editText.trim() || null,
        color: editColor,
      });
    } else if (editText.trim().length > 0) {
      onUpdateMemberDetails({
        memberId: editingMember.id,
        name: editText.trim(),
        color: editColor,
      });
    }
    setEditingMember(null);
  };

  const handleConfirmAddMember = () => {
    const clean = newMemberName.trim();
    if (!clean) return;
    onAddMember(clean, newMemberColor);
    setNewMemberName('');
    setShowAddRow(false);
  };

  const handleSaveSplits = () => {
    if (!isTotalValid) return;
    if (editingMember) {
      commitCurrentEditingMember();
    }
    const numericMap: Record<string, number> = {};
    for (const m of activeMembers) {
      numericMap[m.id] = parsePct(pctInputs[m.id]);
    }
    onSavePercentages(numericMap);
  };

  const handleRequestArchive = (member: SharedGroupMember) => {
    onClose();
    setTimeout(() => {
      onArchiveMember(member);
    }, 220);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 items-center justify-center bg-black/60 px-4 py-6">
        <Pressable className="absolute inset-0" onPress={onClose} />

        <Animated.View
          style={[{ maxWidth: 480, maxHeight: '90%' }, cardStyle]}
          className="w-full rounded-3xl border border-light-border-color bg-light-background p-5 dark:border-dark-border-color dark:bg-dark-background">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="mr-3 flex-1 text-lg font-bold text-light-text-primary dark:text-dark-text-primary">
              Participantes e Porcentagens
            </Text>
            <ActionButton
              icon="x"
              iconSize={18}
              onPress={onClose}
              accessibilityLabel="Fechar ajuste de porcentagens"
            />
          </View>

          <ScrollView
            style={{ flexGrow: 0 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <View className="mb-3 flex-row items-center justify-between">
              <View className="flex-row items-center gap-1.5">
                <Text className="text-xs font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                  Soma:
                </Text>
                <Text
                  className={
                    isTotalValid
                      ? 'text-sm font-bold text-light-income-color dark:text-dark-income-color'
                      : 'text-sm font-bold text-light-expense-color dark:text-dark-expense-color'
                  }>
                  {totalPct.toFixed(2).replace('.', ',')}%
                </Text>
              </View>

              <TouchableOpacity activeOpacity={0.8} onPress={handleEqualize}>
                <Animated.View
                  style={equalBtnStyle}
                  className="flex-row items-center gap-1.5 rounded-xl bg-light-primary-gold/20 px-3 py-2 dark:bg-dark-primary-gold/20">
                  <Feather name="percent" size={13} color={colors.primaryGold} />
                  <Text className="text-xs font-bold text-light-primary-gold dark:text-dark-primary-gold">
                    Dividir igualmente
                  </Text>
                </Animated.View>
              </TouchableOpacity>
            </View>

            <View className="gap-2.5">
              {activeMembers.map((member) => {
                const isEditing = editingMember?.id === member.id;
                const displayName = getMemberDisplayName(member, 'app');

                return (
                  <View
                    key={member.id}
                    className="rounded-2xl border border-light-border-color bg-light-card-background p-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="flex-1 flex-row items-center gap-2.5">
                        <View
                          className="h-10 w-10 items-center justify-center rounded-xl"
                          style={{ backgroundColor: member.color + '20' }}>
                          <Feather
                            name={member.isOwner ? 'user-check' : 'user'}
                            size={18}
                            color={member.color}
                          />
                        </View>
                        <View className="flex-1">
                          <Text
                            className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary"
                            numberOfLines={1}>
                            {displayName}
                          </Text>
                          {member.isOwner && !member.alias && (
                            <Text className="mt-0.5 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                              Toque no lápis para definir seu nome
                            </Text>
                          )}
                        </View>
                      </View>

                      <View className="flex-row items-center gap-1.5">
                        <View className="h-10 flex-row items-center rounded-xl border border-light-border-color bg-light-icon-background px-2.5 dark:border-dark-border-color dark:bg-dark-icon-background">
                          <RNTextInput
                            value={pctInputs[member.id] ?? ''}
                            onChangeText={(txt) =>
                              setPctInputs((prev) => ({ ...prev, [member.id]: txt }))
                            }
                            keyboardType="decimal-pad"
                            selectTextOnFocus
                            style={{
                              width: 54,
                              textAlign: 'right',
                              fontSize: 14,
                              fontWeight: '700',
                              color: colors.textPrimary,
                              paddingVertical: 0,
                            }}
                            placeholder="0,00"
                            placeholderTextColor={colors.textSecondary}
                          />
                          <Text className="ml-1 text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary">
                            %
                          </Text>
                        </View>

                        <TouchableOpacity
                          onPress={() =>
                            isEditing
                              ? setEditingMember(null)
                              : handleStartEditMember(member)
                          }
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                          className="h-9 w-9 items-center justify-center rounded-xl bg-light-icon-background dark:bg-dark-icon-background">
                          <Feather name="edit-2" size={14} color={colors.primaryGold} />
                        </TouchableOpacity>

                        {!member.isOwner && activeMembers.length > 2 && (
                          <TouchableOpacity
                            onPress={() => handleRequestArchive(member)}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            className="h-9 w-9 items-center justify-center rounded-xl bg-light-expense-color/15 dark:bg-dark-expense-color/15">
                            <Feather
                              name="archive"
                              size={14}
                              color={colors.expenseColor}
                            />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    {isEditing && (
                      <View className="mt-3 gap-2.5 border-t border-light-border-color pt-3 dark:border-dark-border-color">
                        <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                          {member.isOwner
                            ? 'Seu nome real / Alias (usado na tela e no Excel)'
                            : 'Nome do participante'}
                        </Text>
                        <View className="h-11 justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3 dark:border-dark-border-color dark:bg-dark-icon-background">
                          <RNTextInput
                            value={editText}
                            onChangeText={setEditText}
                            placeholder={
                              member.isOwner
                                ? 'Digite seu nome...'
                                : 'Nome da pessoa...'
                            }
                            placeholderTextColor={colors.textSecondary}
                            style={{ fontSize: 14, color: colors.textPrimary }}
                          />
                        </View>

                        <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                          Cor da pessoa
                        </Text>
                        <ColorPickerCarousel
                          selectedColor={editColor}
                          onSelectColor={setEditColor}
                          colors={colors}
                        />

                        <AppButton
                          label="Aplicar nome e cor"
                          compact
                          onPress={commitCurrentEditingMember}
                        />
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {showAddRow ? (
              <View className="mt-3 gap-2.5 rounded-2xl border border-light-border-color bg-light-card-background p-3.5 dark:border-dark-border-color dark:bg-dark-card-background">
                <Text className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">
                  Nova pessoa no grupo
                </Text>
                <View className="h-11 justify-center rounded-xl border border-light-border-color bg-light-icon-background px-3 dark:border-dark-border-color dark:bg-dark-icon-background">
                  <RNTextInput
                    value={newMemberName}
                    onChangeText={setNewMemberName}
                    placeholder="Nome da pessoa..."
                    placeholderTextColor={colors.textSecondary}
                    style={{ fontSize: 14, color: colors.textPrimary }}
                  />
                </View>

                <ColorPickerCarousel
                  selectedColor={newMemberColor}
                  onSelectColor={setNewMemberColor}
                  colors={colors}
                />

                <View className="flex-row gap-2">
                  <AppButton
                    label="Cancelar"
                    size="half"
                    compact
                    bgColor={colors.iconBackground}
                    textColor={colors.textSecondary}
                    borderColor={colors.borderColor}
                    onPress={() => setShowAddRow(false)}
                  />
                  <AppButton
                    label="Adicionar"
                    size="half"
                    compact
                    onPress={handleConfirmAddMember}
                    disabled={!newMemberName.trim()}
                  />
                </View>
              </View>
            ) : (
              <TouchableOpacity
                onPress={() => setShowAddRow(true)}
                activeOpacity={0.8}
                className="mt-3 flex-row items-center justify-center gap-2 rounded-2xl border border-light-border-color bg-light-primary-gold/15 py-3 dark:border-dark-border-color dark:bg-dark-primary-gold/15">
                <Feather name="user-plus" size={16} color={colors.primaryGold} />
                <Text className="text-sm font-bold text-light-primary-gold dark:text-dark-primary-gold">
                  Adicionar pessoa
                </Text>
              </TouchableOpacity>
            )}

            {archivedMembers.length > 0 && (
              <View className="mt-4">
                <Text className="mb-2 text-[11px] font-bold uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                  Participantes arquivados (histórico preservado)
                </Text>
                <View className="gap-2">
                  {archivedMembers.map((m) => (
                    <View
                      key={m.id}
                      className="flex-row items-center justify-between rounded-xl border border-light-border-color bg-light-card-background px-3 py-2.5 dark:border-dark-border-color dark:bg-dark-card-background">
                      <View className="flex-row items-center gap-2">
                        <View
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: m.color }}
                        />
                        <Text className="text-xs font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                          {m.name}
                        </Text>
                      </View>
                      <Text className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                        Arquivado em{' '}
                        {m.archivedAt
                          ? new Date(m.archivedAt).toLocaleDateString('pt-BR')
                          : '-'}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>

          {!isTotalValid && (
            <Text className="mt-3 text-center text-xs font-semibold text-light-expense-color dark:text-dark-expense-color">
              Ajuste os valores para que a soma feche em 100,00%.
            </Text>
          )}

          <View className="mt-4">
            <AppButton
              label="Salvar Porcentagens"
              onPress={handleSaveSplits}
              disabled={!isTotalValid}
              size="full"
            />
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
