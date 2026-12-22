/**
 * Extracts only the modified fields from a TanStack Form using `fieldMeta.isDefaultValue`.
 *
 * `isDefaultValue === false` means the current value differs from `defaultValues` —
 * the right flag for building a PATCH (non-persistent: actual value vs. default).
 */
export function buildFormPatch<T extends Record<string, unknown>>(
  fieldMeta: Record<string, { isDefaultValue: boolean }>,
  value: T,
): Partial<T> {
  return Object.entries(fieldMeta).reduce(
    (acc, [fieldName, meta]) => {
      if (!meta.isDefaultValue) {
        acc[fieldName as keyof T] = value[fieldName as keyof T];
      }
      return acc;
    },
    {} as Partial<T>,
  );
}
