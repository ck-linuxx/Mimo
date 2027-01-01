import { and, asc, eq } from 'drizzle-orm';
import { db } from 'db/client';
import { accounts, categories, sharedGroupMembers, sharedGroups } from 'db/schema';
import type { Account, Category, SharedGroup, SharedGroupMember } from 'types';
import { PRESET_COLORS } from 'utils/categoryConstants';

export interface SharedGroupFormInitialData {
  name: string;
  description: string;
  color: string;
  icon: string;
  category: Category | null;
  account: Account | null;
  ownerAlias: string;
  ownerColor: string;
}

export const DEFAULT_SHARED_GROUP_FORM: SharedGroupFormInitialData = {
  name: '',
  description: '',
  color: PRESET_COLORS[0],
  icon: 'home',
  category: null,
  account: null,
  ownerAlias: '',
  ownerColor: PRESET_COLORS[2],
};

/**
 * Loads the values used to pre-fill the shared group edit form (group meta, default
 * category/account and owner member alias/color).
 */
export function getSharedGroupFormInitialData(groupId: string): SharedGroupFormInitialData {
  const group = db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get();
  const category = group?.categoryId
    ? (db.select().from(categories).where(eq(categories.id, group.categoryId)).get() ?? null)
    : null;
  const account = group?.accountId
    ? (db.select().from(accounts).where(eq(accounts.id, group.accountId)).get() ?? null)
    : null;
  const owner = db
    .select()
    .from(sharedGroupMembers)
    .where(and(eq(sharedGroupMembers.groupId, groupId), eq(sharedGroupMembers.isOwner, true)))
    .get();

  return {
    name: group?.name ?? '',
    description: group?.description ?? '',
    color: group?.color ?? DEFAULT_SHARED_GROUP_FORM.color,
    icon: group?.icon ?? DEFAULT_SHARED_GROUP_FORM.icon,
    category,
    account,
    ownerAlias: owner?.alias ?? '',
    ownerColor: owner?.color ?? DEFAULT_SHARED_GROUP_FORM.ownerColor,
  };
}

/** Lists the members of a group ordered by creation date. */
export function getSharedGroupMembers(groupId: string): SharedGroupMember[] {
  return db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, groupId))
    .orderBy(asc(sharedGroupMembers.createdAt))
    .all();
}

/** Fetches a single shared group by its ID, or returns null when not found. */
export function getSharedGroupById(groupId: string): SharedGroup | null {
  return db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get() ?? null;
}
