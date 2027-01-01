import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import XLSX from 'xlsx-js-style';
import type {
  Category,
  SharedGroup,
  SharedGroupMember,
  Transaction,
  TransactionGroup,
} from 'db/schema';
import { buildYearSheetRows } from './buildRows';

/**
 * Normalizes a group name into an ASCII-safe filename slug.
 */
export function slugifyFileName(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'grupo'
  );
}

/**
 * Builds the multi-sheet `.xlsx` workbook for `[startYear .. endYear]`.
 */
export function buildSharedGroupWorkbook(params: {
  group: SharedGroup;
  members: SharedGroupMember[];
  validRangeTxs: Transaction[];
  membersMap: Map<string, SharedGroupMember>;
  categoriesMap: Map<string, Category>;
  txGroupsMap: Map<string, TransactionGroup>;
  startYear: number;
  endYear: number;
}): { workbook: XLSX.WorkBook; yearCount: number } {
  const {
    group,
    members,
    validRangeTxs,
    membersMap,
    categoriesMap,
    txGroupsMap,
    startYear,
    endYear,
  } = params;

  const workbook = XLSX.utils.book_new();
  let exportedYearCount = 0;

  for (let year = startYear; year <= endYear; year++) {
    const { sheetRows, legendStartRowIdx, legendCount } = buildYearSheetRows({
      year,
      group,
      members,
      validRangeTxs,
      membersMap,
      categoriesMap,
      txGroupsMap,
    });

    const ws = XLSX.utils.aoa_to_sheet(sheetRows);

    ws['!cols'] = [
      { wch: 28 },
      { wch: 22 },
      { wch: 18 },
      { wch: 22 },
      ...Array.from({ length: 12 }, () => ({ wch: 15 })),
      { wch: 17 },
    ];

    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 16 } },
      { s: { r: legendStartRowIdx - 1, c: 1 }, e: { r: legendStartRowIdx - 1, c: 16 } },
      ...Array.from({ length: legendCount }, (_, idx) => ({
        s: { r: legendStartRowIdx + idx, c: 1 },
        e: { r: legendStartRowIdx + idx, c: 16 },
      })),
    ];

    XLSX.utils.book_append_sheet(workbook, ws, String(year));
    exportedYearCount += 1;
  }

  return { workbook, yearCount: exportedYearCount };
}

/**
 * Writes the workbook to a downloadable blob on web or caches and shares it on native platforms.
 */
export async function shareWorkbookFile(params: {
  workbook: XLSX.WorkBook;
  fileName: string;
  groupName: string;
  onBeforeShare?: () => void | Promise<void>;
}): Promise<void> {
  const { workbook, fileName, groupName, onBeforeShare } = params;

  if (Platform.OS === 'web') {
    const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    await onBeforeShare?.();
    return;
  }

  const base64Data = XLSX.write(workbook, { bookType: 'xlsx', type: 'base64' }) as string;
  const destUri = `${FileSystem.cacheDirectory ?? ''}${fileName}`;

  await FileSystem.writeAsStringAsync(destUri, base64Data, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('O compartilhamento de arquivos não está disponível neste dispositivo.');
  }

  if (onBeforeShare) {
    await onBeforeShare();
  }

  await Sharing.shareAsync(destUri, {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    dialogTitle: `Compartilhar Rateio — ${groupName}`,
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });
}
