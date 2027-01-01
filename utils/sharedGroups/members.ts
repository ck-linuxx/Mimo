import type { SharedGroupMember } from 'types';
import { PRESET_COLORS } from 'utils/categoryConstants';

/**
 * Picks the next unused color from `PRESET_COLORS`, cycling when all are used.
 */
export function pickNextMemberColor(usedColors: string[]): string {
  const normalizedUsed = new Set(usedColors.map((c) => c.toUpperCase()));
  for (const color of PRESET_COLORS) {
    if (!normalizedUsed.has(color.toUpperCase())) {
      return color;
    }
  }
  return PRESET_COLORS[usedColors.length % PRESET_COLORS.length];
}

/**
 * Formats a participant's display label depending on context:
 * - `'app'`: shows `"<Alias> (Eu)"` for the owner when alias is set, otherwise `"Eu"`.
 * - `'export'`: shows `"<Alias>"` for the owner when alias is set, preventing ambiguity in shared spreadsheets.
 */
export function getMemberDisplayName(
  member: Pick<SharedGroupMember, 'name' | 'alias' | 'isOwner'>,
  mode: 'app' | 'export' = 'app'
): string {
  if (member.isOwner) {
    const cleanAlias = member.alias?.trim();
    if (mode === 'export') {
      if (cleanAlias) return cleanAlias;
      const cleanName = member.name.trim();
      return cleanName || 'Eu';
    }
    return cleanAlias ? `${cleanAlias} (Eu)` : 'Eu';
  }
  return member.name.trim() || 'Participante';
}

/**
 * Determines whether a member was active at `dateTs`.
 * Once archived, transactions up to `archivedAt` remain valid; transactions after `archivedAt` are ignored.
 */
export function isMemberActiveAt(
  member: Pick<SharedGroupMember, 'archivedAt'>,
  dateTs: number
): boolean {
  return member.archivedAt == null || dateTs <= member.archivedAt;
}
