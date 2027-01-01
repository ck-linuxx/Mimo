import { useCallback, useMemo, useState } from 'react';
import type { SharedGroupMember } from 'types';
import { PRESET_COLORS } from 'utils/categoryConstants';
import { pickNextMemberColor } from 'utils/sharedGroups/members';
import { round2 } from 'utils/number';
import { computeEqualPercentages } from 'utils/sharedGroups/splits';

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

function parsePct(raw: string | undefined): number {
  if (!raw) return 0;
  const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const parsed = parseFloat(normalized);
  return Number.isNaN(parsed) ? 0 : round2(parsed);
}

interface UseMemberPercentagesDraftParams {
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
}

/**
 * Manages draft percentage inputs, inline member editing, and new-member addition
 * inside `ManageMemberPercentagesModal`.
 */
export function useMemberPercentagesDraft({
  members,
  effectivePercentages,
  onSavePercentages,
  onAddMember,
  onUpdateMemberDetails,
}: UseMemberPercentagesDraftParams) {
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

  const totalPct = useMemo(() => {
    let sum = 0;
    for (const m of activeMembers) {
      sum += parsePct(pctInputs[m.id]);
    }
    return round2(sum);
  }, [activeMembers, pctInputs]);

  const isTotalValid = Math.abs(totalPct - 100) <= 0.1;

  const setMemberPctInput = useCallback((memberId: string, value: string) => {
    setPctInputs((prev) => ({ ...prev, [memberId]: value }));
  }, []);

  const equalize = useCallback(() => {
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
  }, [activeMembers]);

  const startEditMember = useCallback((member: SharedGroupMember) => {
    setEditingMember(member);
    setEditText(member.isOwner ? (member.alias ?? '') : member.name);
    setEditColor(member.color);
  }, []);

  const cancelEditMember = useCallback(() => {
    setEditingMember(null);
  }, []);

  const commitEditingMember = useCallback(() => {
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
  }, [editColor, editText, editingMember, onUpdateMemberDetails]);

  const confirmAddMember = useCallback(() => {
    const clean = newMemberName.trim();
    if (!clean) return;
    onAddMember(clean, newMemberColor);
    setNewMemberName('');
    setShowAddRow(false);
  }, [newMemberColor, newMemberName, onAddMember]);

  const saveSplits = useCallback(() => {
    if (!isTotalValid) return;
    if (editingMember) {
      commitEditingMember();
    }
    const numericMap: Record<string, number> = {};
    for (const m of activeMembers) {
      numericMap[m.id] = parsePct(pctInputs[m.id]);
    }
    onSavePercentages(numericMap);
  }, [activeMembers, commitEditingMember, editingMember, isTotalValid, onSavePercentages, pctInputs]);

  return {
    activeMembers,
    archivedMembers,
    pctInputs,
    setMemberPctInput,
    totalPct,
    isTotalValid,
    equalize,
    editingMember,
    editText,
    setEditText,
    editColor,
    setEditColor,
    startEditMember,
    cancelEditMember,
    commitEditingMember,
    showAddRow,
    setShowAddRow,
    newMemberName,
    setNewMemberName,
    newMemberColor,
    setNewMemberColor,
    confirmAddMember,
    saveSplits,
  };
}
