import { useCallback, useEffect, useRef, useState } from 'react';
import type { SharedGroup, SharedGroupMember } from 'types';
import {
  getSharedGroupById,
  getSharedGroupMembers,
} from 'services/sharedGroups/sharedGroupQueries';
import { isMemberActiveAt } from 'utils/sharedGroups/members';

export interface UseTransactionSharedGroupOptions {
  /** Group ID already attached to an existing transaction (edit mode). */
  initialGroupId?: string | null;
  /** Group ID passed via route/props to pre-select on mount (add mode). */
  autoSelectGroupId?: string;
  /** Returns the current transaction timestamp in milliseconds. */
  getTxDateMs: () => number;
  /** Returns the currently selected shared member ID in the form. */
  getCurrentMemberId: () => string;
  /** Updates the form's sharedGroupId field. */
  onGroupIdChange: (groupId: string) => void;
  /** Updates the form's sharedMemberId field. */
  onMemberIdChange: (memberId: string) => void;
  /** Updates the form's isShared toggle when auto-selecting a group. */
  onIsSharedChange?: (isShared: boolean) => void;
}

export interface UseTransactionSharedGroupReturn {
  selectedSharedGroup: SharedGroup | null;
  groupMembers: SharedGroupMember[];
  applySharedGroupSelection: (group: SharedGroup) => void;
  resetSharedGroup: () => void;
  syncMemberOnDateChange: (nextDateMs: number) => void;
  isSelectedMemberActiveAt: (memberId: string, dateMs: number) => boolean;
}

/**
 * Manages shared-group selection, member loading, and active-member-at-date fallback
 * for transaction creation and editing forms.
 */
export function useTransactionSharedGroup({
  initialGroupId,
  autoSelectGroupId,
  getTxDateMs,
  getCurrentMemberId,
  onGroupIdChange,
  onMemberIdChange,
  onIsSharedChange,
}: UseTransactionSharedGroupOptions): UseTransactionSharedGroupReturn {
  const resolvedInitId = initialGroupId ?? autoSelectGroupId;
  const [selectedSharedGroup, setSelectedSharedGroup] = useState<SharedGroup | null>(() =>
    resolvedInitId ? getSharedGroupById(resolvedInitId) : null
  );
  const [groupMembers, setGroupMembers] = useState<SharedGroupMember[]>(() =>
    resolvedInitId ? getSharedGroupMembers(resolvedInitId) : []
  );

  const callbacksRef = useRef({
    getTxDateMs,
    getCurrentMemberId,
    onGroupIdChange,
    onMemberIdChange,
    onIsSharedChange,
  });

  useEffect(() => {
    callbacksRef.current = {
      getTxDateMs,
      getCurrentMemberId,
      onGroupIdChange,
      onMemberIdChange,
      onIsSharedChange,
    };
  });

  const applySharedGroupSelection = useCallback((group: SharedGroup) => {
    setSelectedSharedGroup(group);
    callbacksRef.current.onGroupIdChange(group.id);
    const members = getSharedGroupMembers(group.id);
    setGroupMembers(members);
    const currentTxDate = callbacksRef.current.getTxDateMs();
    const activeList = members.filter((m) => isMemberActiveAt(m, currentTxDate));
    const defaultMember = activeList.find((m) => m.isOwner) ?? activeList[0] ?? members[0];
    callbacksRef.current.onMemberIdChange(defaultMember?.id ?? '');
  }, []);

  const resetSharedGroup = useCallback(() => {
    setSelectedSharedGroup(null);
    setGroupMembers([]);
    callbacksRef.current.onGroupIdChange('');
    callbacksRef.current.onMemberIdChange('');
  }, []);

  const syncMemberOnDateChange = useCallback(
    (nextDateMs: number) => {
      const currentMemberId = callbacksRef.current.getCurrentMemberId();
      if (!currentMemberId || groupMembers.length === 0) return;

      const selectedMember = groupMembers.find((m) => m.id === currentMemberId);
      if (selectedMember && !isMemberActiveAt(selectedMember, nextDateMs)) {
        const activeAtDate = groupMembers.filter((m) => isMemberActiveAt(m, nextDateMs));
        const fallback = activeAtDate.find((m) => m.isOwner) ?? activeAtDate[0];
        callbacksRef.current.onMemberIdChange(fallback?.id ?? '');
      }
    },
    [groupMembers]
  );

  const isSelectedMemberActiveAt = useCallback(
    (memberId: string, dateMs: number) => {
      const chosenMember = groupMembers.find((m) => m.id === memberId);
      return Boolean(chosenMember && isMemberActiveAt(chosenMember, dateMs));
    },
    [groupMembers]
  );

  useEffect(() => {
    if (!autoSelectGroupId) return;
    const found = getSharedGroupById(autoSelectGroupId);
    if (!found) return;
    callbacksRef.current.onIsSharedChange?.(true);
    callbacksRef.current.onGroupIdChange(found.id);
    const members = getSharedGroupMembers(found.id);
    const currentTxDate = callbacksRef.current.getTxDateMs();
    const activeList = members.filter((m) => isMemberActiveAt(m, currentTxDate));
    const defaultMember = activeList.find((m) => m.isOwner) ?? activeList[0] ?? members[0];
    callbacksRef.current.onMemberIdChange(defaultMember?.id ?? '');
  }, [autoSelectGroupId]);

  return {
    selectedSharedGroup,
    groupMembers,
    applySharedGroupSelection,
    resetSharedGroup,
    syncMemberOnDateChange,
    isSelectedMemberActiveAt,
  };
}
