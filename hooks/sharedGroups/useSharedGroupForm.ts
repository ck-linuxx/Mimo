import { useState } from 'react';
import type { Account, Category } from 'types';
import {
  DEFAULT_SHARED_GROUP_FORM,
  type SharedGroupFormInitialData,
} from 'services/sharedGroups/sharedGroupQueries';

/**
 * Shared form state for creating/editing a shared group (meta + owner profile).
 * Screens own the submit logic; this hook only holds the field state.
 */
export function useSharedGroupForm(initial: SharedGroupFormInitialData = DEFAULT_SHARED_GROUP_FORM) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [color, setColor] = useState<string>(initial.color);
  const [icon, setIcon] = useState<string>(initial.icon);
  const [category, setCategory] = useState<Category | null>(initial.category);
  const [account, setAccount] = useState<Account | null>(initial.account);
  const [ownerAlias, setOwnerAlias] = useState(initial.ownerAlias);
  const [ownerColor, setOwnerColor] = useState<string>(initial.ownerColor);
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  return {
    name,
    setName,
    description,
    setDescription,
    color,
    setColor,
    icon,
    setIcon,
    category,
    setCategory,
    account,
    setAccount,
    ownerAlias,
    setOwnerAlias,
    ownerColor,
    setOwnerColor,
    attemptedSubmit,
    setAttemptedSubmit,
    submitting,
    setSubmitting,
    hasNameError: attemptedSubmit && name.trim().length === 0,
  };
}
