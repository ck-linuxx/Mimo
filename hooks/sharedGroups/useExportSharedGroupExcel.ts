import { useCallback, useState } from 'react';
import { exportSharedGroupExcel } from 'utils/sharedGroups/exportSharedGroupExcel';

export interface ExportSharedExcelResult {
  fileName: string;
  yearCount: number;
  transactionCount: number;
}

interface ExportExcelParams {
  groupId: string;
  startYear: number;
  endYear: number;
  onBeforeShare?: () => void | Promise<void>;
}

interface UseExportSharedGroupExcelReturn {
  exportExcel: (
    params: ExportExcelParams,
    onSuccess?: (result: ExportSharedExcelResult) => void,
    onError?: (errorMessage: string) => void
  ) => void;
  loading: boolean;
  error: string | null;
}

/**
 * Hook wrapping `exportSharedGroupExcel` with loading/error state and clean modal dismissal timing
 * before opening the native OS share sheet.
 */
export function useExportSharedGroupExcel(): UseExportSharedGroupExcelReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const exportExcel = useCallback(
    (
      params: ExportExcelParams,
      onSuccess?: (result: ExportSharedExcelResult) => void,
      onError?: (errorMessage: string) => void
    ) => {
      setLoading(true);
      setError(null);

      setTimeout(async () => {
        try {
          const result = await exportSharedGroupExcel(params);
          onSuccess?.(result);
        } catch (e) {
          const msg =
            e instanceof Error ? e.message : 'Erro ao exportar planilha Excel';
          setError(msg);
          onError?.(msg);
        } finally {
          setLoading(false);
        }
      }, 30);
    },
    []
  );

  return { exportExcel, loading, error };
}
