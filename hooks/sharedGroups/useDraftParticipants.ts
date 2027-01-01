import { useCallback, useMemo, useState } from 'react';
import { PRESET_COLORS } from 'utils/categoryConstants';
import { generateId } from 'utils/generateId';
import { pickNextMemberColor } from 'utils/sharedGroups/members';
import { computeEqualPercentages } from 'utils/sharedGroups/splits';

export interface DraftParticipant {
  tempId: string;
  name: string;
  color: string;
}

export const OWNER_DRAFT_KEY = '__owner__';

/**
 * Manages the draft participants list used while creating a shared group
 * (add/remove/update, equal-split preview and filled-name filtering).
 */
export function useDraftParticipants(ownerColor: string) {
  const [drafts, setDrafts] = useState<DraftParticipant[]>([
    { tempId: generateId(), name: '', color: PRESET_COLORS[9] },
  ]);
  const [expandedColorId, setExpandedColorId] = useState<string | null>(null);

  const previewSplits = useMemo(
    () => computeEqualPercentages([OWNER_DRAFT_KEY, ...drafts.map((m) => m.tempId)], OWNER_DRAFT_KEY),
    [drafts]
  );

  const filled = useMemo(() => drafts.filter((m) => m.name.trim().length > 0), [drafts]);

  const addDraft = useCallback(() => {
    setDrafts((prev) => [
      ...prev,
      {
        tempId: generateId(),
        name: '',
        color: pickNextMemberColor([ownerColor, ...prev.map((p) => p.color)]),
      },
    ]);
  }, [ownerColor]);

  const removeDraft = useCallback((tempId: string) => {
    setDrafts((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.tempId !== tempId)));
  }, []);

  const updateDraft = useCallback(
    (tempId: string, patch: Partial<Omit<DraftParticipant, 'tempId'>>) => {
      setDrafts((prev) => prev.map((p) => (p.tempId === tempId ? { ...p, ...patch } : p)));
    },
    []
  );

  const toggleColor = useCallback((id: string) => {
    setExpandedColorId((prev) => (prev === id ? null : id));
  }, []);

  return {
    drafts,
    filled,
    previewSplits,
    expandedColorId,
    toggleColor,
    addDraft,
    removeDraft,
    updateDraft,
  };
}
