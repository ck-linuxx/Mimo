import type {
  Category,
  SharedGroup,
  SharedGroupMember,
  Transaction,
  TransactionGroup,
} from 'db/schema';
import type { SharedGroupMonthlyResult } from 'types';
import { GroupTypeEnum, TransactionTypeEnum } from 'types';
import { MONTH_SHORT } from 'utils/billingCycle';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import { getYearDateRange } from 'utils/sharedGroups/periods';
import { round2 } from 'utils/number';
import { calculateMonthlyGroupSummary } from 'utils/sharedGroups/summary';
import { appendTransferRows } from './buildSummaryRows';
import { currencyCell, textCell } from './cells';
import {
  blendHexWithWhite,
  darkenHex,
  HEADER_STYLE,
  TOTAL_COL_CELL_STYLE,
  TOTAL_COL_HEADER_STYLE,
  TOTAL_ROW_STYLE,
  type CellStyle,
  type StyledCell,
} from './styles';

export interface YearTransactionRow {
  sortOrder: number;
  description: string;
  member: SharedGroupMember | null;
  typeLabel: string;
  monthlyAmounts: (number | null)[];
}

const TOTAL_COLUMNS = 16;

function emptySpacerRow(): StyledCell[] {
  return Array.from({ length: TOTAL_COLUMNS }, () => textCell('', { border: {} }));
}

/**
 * Returns true if any month in the year has an unequal split among active members.
 */
function hasUnequalSplitInYear(monthlySummaries: SharedGroupMonthlyResult[]): boolean {
  return monthlySummaries.some((summary) => {
    const active = summary.memberSummaries.filter((ms) => ms.isActiveInMonth);
    if (active.length <= 1) return false;
    const expectedEqual = 100 / active.length;
    return active.some((ms) => Math.abs(ms.effectivePercentage - expectedEqual) > 0.05);
  });
}

/**
 * Aggregates and sorts a year's transactions into 12-month row entries, consolidating
 * both recurring and installment groups into single rows across the year.
 */
export function buildTransactionRowsForYear(params: {
  year: number;
  yearTransactions: Transaction[];
  membersMap: Map<string, SharedGroupMember>;
  categoriesMap?: Map<string, Category>;
  txGroupsMap: Map<string, TransactionGroup>;
}): YearTransactionRow[] {
  const { yearTransactions, membersMap, txGroupsMap } = params;
  const groupedRowMap = new Map<string, YearTransactionRow>();
  const singleRows: YearTransactionRow[] = [];

  const sortedTxs = [...yearTransactions].sort((a, b) => a.date - b.date);

  for (const tx of sortedTxs) {
    const d = new Date(tx.date);
    const mIdx = d.getMonth();
    const signedVal = tx.type === TransactionTypeEnum.Income ? -tx.amount : tx.amount;
    const member = tx.sharedMemberId ? (membersMap.get(tx.sharedMemberId) ?? null) : null;
    const txGroup = tx.transactionGroupId
      ? (txGroupsMap.get(tx.transactionGroupId) ?? null)
      : null;

    if (
      txGroup &&
      (txGroup.type === GroupTypeEnum.Recurring || txGroup.type === GroupTypeEnum.Installment)
    ) {
      const key = `${txGroup.id}::${tx.sharedMemberId ?? 'none'}`;
      const existing = groupedRowMap.get(key);
      if (existing) {
        existing.monthlyAmounts[mIdx] = round2(
          (existing.monthlyAmounts[mIdx] ?? 0) + signedVal
        );
      } else {
        const amounts: (number | null)[] = Array(12).fill(null);
        amounts[mIdx] = round2(signedVal);
        const totalInst = txGroup.totalInstallments ?? tx.installmentNumber ?? 1;
        const typeLabel =
          txGroup.type === GroupTypeEnum.Recurring ? 'Mensal' : `${totalInst}x`;
        groupedRowMap.set(key, {
          sortOrder: tx.date,
          description: tx.description,
          member,
          typeLabel,
          monthlyAmounts: amounts,
        });
      }
    } else {
      const amounts: (number | null)[] = Array(12).fill(null);
      amounts[mIdx] = round2(signedVal);
      const dayStr = String(d.getDate()).padStart(2, '0');
      const monthStr = String(mIdx + 1).padStart(2, '0');
      singleRows.push({
        sortOrder: tx.date,
        description: `${tx.description} (${dayStr}/${monthStr})`,
        member,
        typeLabel: 'Única',
        monthlyAmounts: amounts,
      });
    }
  }

  return [...Array.from(groupedRowMap.values()), ...singleRows].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
}

/**
 * Appends a member's `PAGO POR <NOME>` section, item rows, and `Subtotal <Nome>` row.
 */
function appendPayerSection(params: {
  sheetRows: StyledCell[][];
  bcMergeRowIndices: number[];
  payerName: string;
  payerColor: string;
  rows: YearTransactionRow[];
}): void {
  const { sheetRows, bcMergeRowIndices, payerName, payerColor, rows } = params;
  const tintSoft = blendHexWithWhite(payerColor, 0.16);
  const tintStrong = blendHexWithWhite(payerColor, 0.28);
  const darkTextRgb = darkenHex(payerColor, 0.55);

  const softFillStyle: CellStyle = {
    fill: { patternType: 'solid', fgColor: { rgb: tintSoft } },
  };
  const strongFillStyle: CellStyle = {
    fill: { patternType: 'solid', fgColor: { rgb: tintStrong } },
    font: { bold: true },
  };

  bcMergeRowIndices.push(sheetRows.length);
  sheetRows.push([
    textCell(`PAGO POR ${payerName.toUpperCase()}`, {
      ...softFillStyle,
      font: { bold: true, color: { rgb: darkTextRgb } },
    }),
    textCell('', softFillStyle),
    textCell('', softFillStyle),
    ...Array.from({ length: 12 }, () => textCell('', softFillStyle)),
    textCell('', softFillStyle),
  ]);

  const monthlySubtotals = Array(12).fill(0);
  for (const row of rows) {
    const rowTotal = round2(
      row.monthlyAmounts.reduce<number>((acc, val) => acc + (val ?? 0), 0)
    );
    row.monthlyAmounts.forEach((val, idx) => {
      if (val != null) monthlySubtotals[idx] = round2(monthlySubtotals[idx] + val);
    });

    bcMergeRowIndices.push(sheetRows.length);
    sheetRows.push([
      textCell(row.description, softFillStyle),
      textCell(row.typeLabel, {
        ...softFillStyle,
        alignment: { vertical: 'center', horizontal: 'center' },
      }),
      textCell('', softFillStyle),
      ...row.monthlyAmounts.map((val) => currencyCell(val, softFillStyle)),
      currencyCell(rowTotal, TOTAL_COL_CELL_STYLE),
    ]);
  }

  const annualSubtotal = round2(monthlySubtotals.reduce((acc, v) => acc + v, 0));
  bcMergeRowIndices.push(sheetRows.length);
  sheetRows.push([
    textCell(`Subtotal ${payerName}`, {
      ...strongFillStyle,
      font: { bold: true, color: { rgb: darkTextRgb } },
    }),
    textCell('', strongFillStyle),
    textCell('', strongFillStyle),
    ...monthlySubtotals.map((val) => currencyCell(val, strongFillStyle)),
    currencyCell(annualSubtotal, TOTAL_COL_CELL_STYLE),
  ]);
}

/**
 * Builds all styled cell rows and merge metadata for a single year's 16-column worksheet.
 */
export function buildYearSheetRows(params: {
  year: number;
  group: SharedGroup;
  members: SharedGroupMember[];
  validRangeTxs: Transaction[];
  membersMap: Map<string, SharedGroupMember>;
  categoriesMap?: Map<string, Category>;
  txGroupsMap: Map<string, TransactionGroup>;
}): {
  sheetRows: StyledCell[][];
  bcMergeRowIndices: number[];
} {
  const { year, group, members, validRangeTxs, membersMap, txGroupsMap } = params;

  const yy = String(year).slice(-2);
  const monthHeaders = MONTH_SHORT.map((label) => `${label}/${yy}`);
  const { start: yearStart, end: yearEnd } = getYearDateRange(year);
  const yearTxs = validRangeTxs.filter(
    (tx) => tx.date >= yearStart && tx.date <= yearEnd
  );

  const monthlySummaries = Array.from({ length: 12 }, (_, mIdx) =>
    calculateMonthlyGroupSummary({
      year,
      month: mIdx,
      group,
      members,
      transactions: yearTxs,
    })
  );

  const txRows = buildTransactionRowsForYear({
    year,
    yearTransactions: yearTxs,
    membersMap,
    txGroupsMap,
  });

  const sheetRows: StyledCell[][] = [];
  const bcMergeRowIndices: number[] = [];

  sheetRows.push(
    Array.from({ length: TOTAL_COLUMNS }, (_, idx) =>
      textCell(idx === 0 ? `${group.name.toUpperCase()} — RATEIO ${year}` : '', {
        font: { bold: true, sz: 13, color: { rgb: '111827' } },
        fill: { patternType: 'solid', fgColor: { rgb: 'FDE68A' } },
        alignment: { vertical: 'center', horizontal: 'left' },
      })
    )
  );

  sheetRows.push(
    Array.from({ length: TOTAL_COLUMNS }, (_, idx) =>
      textCell(idx === 0 ? 'Valores em R$.' : '', {
        font: { italic: true, sz: 10, color: { rgb: '4B5563' } },
        alignment: { vertical: 'center', horizontal: 'left' },
        border: {},
      })
    )
  );

  sheetRows.push(emptySpacerRow());

  bcMergeRowIndices.push(sheetRows.length);
  sheetRows.push([
    textCell('DESPESAS', {
      ...HEADER_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('Parcelas', HEADER_STYLE),
    textCell('', HEADER_STYLE),
    ...monthHeaders.map((h) => textCell(h, HEADER_STYLE)),
    textCell(`Total ${year}`, TOTAL_COL_HEADER_STYLE),
  ]);

  if (txRows.length === 0) {
    bcMergeRowIndices.push(sheetRows.length);
    sheetRows.push([
      textCell('Nenhuma transação registrada neste ano', {
        font: { italic: true, color: { rgb: '6B7280' } },
      }),
      textCell('-', { alignment: { vertical: 'center', horizontal: 'center' } }),
      textCell(''),
      ...Array.from({ length: 12 }, () => currencyCell(null)),
      currencyCell(0, TOTAL_COL_CELL_STYLE),
    ]);
  } else {
    const rowsByMemberId = new Map<string, YearTransactionRow[]>();
    for (const row of txRows) {
      const key = row.member?.id ?? 'unassigned';
      const bucket = rowsByMemberId.get(key) ?? [];
      bucket.push(row);
      rowsByMemberId.set(key, bucket);
    }

    for (const member of members) {
      const memberRows = rowsByMemberId.get(member.id);
      if (!memberRows || memberRows.length === 0) continue;
      appendPayerSection({
        sheetRows,
        bcMergeRowIndices,
        payerName: getMemberDisplayName(member, 'export'),
        payerColor: member.color,
        rows: memberRows,
      });
    }

    const unassignedRows = rowsByMemberId.get('unassigned');
    if (unassignedRows && unassignedRows.length > 0) {
      appendPayerSection({
        sheetRows,
        bcMergeRowIndices,
        payerName: 'Contas Conjuntas',
        payerColor: '#6B7280',
        rows: unassignedRows,
      });
    }
  }

  const monthlyTotals = monthlySummaries.map((s) => s.totalAmount);
  const annualGroupTotal = round2(monthlyTotals.reduce((acc, v) => acc + v, 0));

  bcMergeRowIndices.push(sheetRows.length);
  sheetRows.push([
    textCell('TOTAL GERAL', {
      ...TOTAL_ROW_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('', TOTAL_ROW_STYLE),
    textCell('', TOTAL_ROW_STYLE),
    ...monthlyTotals.map((val) =>
      currencyCell(val, {
        ...TOTAL_ROW_STYLE,
        alignment: { vertical: 'center', horizontal: 'right' },
      })
    ),
    currencyCell(annualGroupTotal, TOTAL_COL_CELL_STYLE),
  ]);

  if (hasUnequalSplitInYear(monthlySummaries)) {
    for (const member of members) {
      const isActiveAnyMonth = monthlySummaries.some((s) =>
        s.memberSummaries.some((ms) => ms.member.id === member.id && ms.isActiveInMonth)
      );
      if (!isActiveAnyMonth) continue;

      const tintSoft = blendHexWithWhite(member.color, 0.16);
      const darkTextRgb = darkenHex(member.color, 0.55);
      const quotaStyle: CellStyle = {
        fill: { patternType: 'solid', fgColor: { rgb: tintSoft } },
      };

      let annualQuota = 0;
      const quotaCells = monthlySummaries.map((s) => {
        const ms = s.memberSummaries.find((it) => it.member.id === member.id);
        if (!ms || !ms.isActiveInMonth) {
          return currencyCell(null, quotaStyle);
        }
        annualQuota += ms.quotaAmount;
        return currencyCell(ms.quotaAmount, quotaStyle);
      });

      bcMergeRowIndices.push(sheetRows.length);
      sheetRows.push([
        textCell(`Cota ${getMemberDisplayName(member, 'export')}`, {
          ...quotaStyle,
          font: { bold: true, color: { rgb: darkTextRgb } },
        }),
        textCell('', quotaStyle),
        textCell('', quotaStyle),
        ...quotaCells,
        currencyCell(round2(annualQuota), TOTAL_COL_CELL_STYLE),
      ]);
    }
  }

  sheetRows.push(emptySpacerRow());
  appendTransferRows(sheetRows, monthlySummaries, monthHeaders, year);

  return { sheetRows, bcMergeRowIndices };
}
