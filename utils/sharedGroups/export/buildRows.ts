import type {
  Category,
  SharedGroup,
  SharedGroupMember,
  Transaction,
  TransactionGroup,
} from 'db/schema';
import { GroupTypeEnum, TransactionTypeEnum } from 'types';
import { MONTH_SHORT } from 'utils/billingCycle';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import { round2 } from 'utils/sharedGroups/splits';
import { calculateMonthlyGroupSummary } from 'utils/sharedGroups/summary';
import { getYearDateRange } from 'utils/sharedGroups/periods';
import { PAYMENT_TYPE_OPTIONS } from 'utils/transactionLabels';
import { appendMemberSummaryRows, appendTransferRows } from './buildSummaryRows';
import { currencyCell, textCell } from './cells';
import {
  blendHexWithWhite,
  darkenHex,
  HEADER_STYLE,
  LEGEND_HEADER_STYLE,
  TOTAL_ROW_STYLE,
  type StyledCell,
} from './styles';

export interface YearTransactionRow {
  sortOrder: number;
  description: string;
  categoryName: string;
  member: SharedGroupMember | null;
  typeLabel: string;
  monthlyAmounts: (number | null)[];
}

const LEGEND_ENTRIES: [string, string][] = [
  [
    '% Vigente',
    'Porcentagem de participação combinada para aquela pessoa nas despesas daquele mês.',
  ],
  [
    'Já pagou na conta',
    'Soma das contas do grupo que estão no nome/cartão/conta daquela pessoa e foram pagas diretamente por ela.',
  ],
  [
    'Deveria pagar (Cota)',
    'Parte justa que cabe à pessoa no total das despesas do grupo no mês (Total do Grupo no Mês × % Vigente).',
  ],
  [
    'Saldo (Pago - Cota)',
    'Diferença entre o que a pessoa já pagou e a sua Cota. Positivo (+) = pagou a mais e tem a receber; Negativo (-) = pagou menos que sua cota e deve enviar a diferença.',
  ],
  [
    'PARA QUEM ENVIAR',
    'Valor final exato que quem ficou com saldo negativo deve transferir (Pix) para quem ficou positivo para quitar o mês.',
  ],
];

/**
 * Aggregates and sorts a year's transactions into 12-month row entries for Excel export.
 */
export function buildTransactionRowsForYear(params: {
  year: number;
  yearTransactions: Transaction[];
  membersMap: Map<string, SharedGroupMember>;
  categoriesMap: Map<string, Category>;
  txGroupsMap: Map<string, TransactionGroup>;
}): YearTransactionRow[] {
  const { yearTransactions, membersMap, categoriesMap, txGroupsMap } = params;
  const recurringRowMap = new Map<string, YearTransactionRow>();
  const singleAndInstallmentRows: YearTransactionRow[] = [];

  const recurringLabel =
    PAYMENT_TYPE_OPTIONS.find((o) => o.key === GroupTypeEnum.Recurring)?.label ??
    'Recorrente';
  const installmentLabel =
    PAYMENT_TYPE_OPTIONS.find((o) => o.key === GroupTypeEnum.Installment)?.label ??
    'Parcelada';
  const singleLabel =
    PAYMENT_TYPE_OPTIONS.find((o) => o.key === 'single')?.label ?? 'Única';

  const sortedTxs = [...yearTransactions].sort((a, b) => a.date - b.date);

  for (const tx of sortedTxs) {
    const d = new Date(tx.date);
    const mIdx = d.getMonth();
    const signedVal = tx.type === TransactionTypeEnum.Income ? -tx.amount : tx.amount;
    const member = tx.sharedMemberId ? (membersMap.get(tx.sharedMemberId) ?? null) : null;
    const catName = tx.categoryId
      ? (categoriesMap.get(tx.categoryId)?.name ?? 'Sem categoria')
      : 'Sem categoria';
    const txGroup = tx.transactionGroupId
      ? (txGroupsMap.get(tx.transactionGroupId) ?? null)
      : null;

    if (txGroup?.type === GroupTypeEnum.Recurring) {
      const key = `${txGroup.id}::${tx.sharedMemberId ?? 'none'}`;
      const existing = recurringRowMap.get(key);
      if (existing) {
        existing.monthlyAmounts[mIdx] = round2(
          (existing.monthlyAmounts[mIdx] ?? 0) + signedVal
        );
      } else {
        const amounts: (number | null)[] = Array(12).fill(null);
        amounts[mIdx] = round2(signedVal);
        recurringRowMap.set(key, {
          sortOrder: tx.date,
          description: tx.description,
          categoryName: catName,
          member,
          typeLabel: recurringLabel,
          monthlyAmounts: amounts,
        });
      }
    } else if (txGroup?.type === GroupTypeEnum.Installment) {
      const amounts: (number | null)[] = Array(12).fill(null);
      amounts[mIdx] = round2(signedVal);
      const currentInst = tx.installmentNumber ?? 1;
      const totalInst = txGroup.totalInstallments ?? currentInst;
      singleAndInstallmentRows.push({
        sortOrder: tx.date,
        description: tx.description,
        categoryName: catName,
        member,
        typeLabel: `${installmentLabel} (${currentInst} de ${totalInst}x)`,
        monthlyAmounts: amounts,
      });
    } else {
      const amounts: (number | null)[] = Array(12).fill(null);
      amounts[mIdx] = round2(signedVal);
      const dayStr = String(d.getDate()).padStart(2, '0');
      const monthStr = String(mIdx + 1).padStart(2, '0');
      singleAndInstallmentRows.push({
        sortOrder: tx.date,
        description: `${tx.description} (${dayStr}/${monthStr})`,
        categoryName: catName,
        member,
        typeLabel: singleLabel,
        monthlyAmounts: amounts,
      });
    }
  }

  return [...Array.from(recurringRowMap.values()), ...singleAndInstallmentRows].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
}

/**
 * Builds all styled cell rows and merge metadata for a single year's worksheet.
 */
export function buildYearSheetRows(params: {
  year: number;
  group: SharedGroup;
  members: SharedGroupMember[];
  validRangeTxs: Transaction[];
  membersMap: Map<string, SharedGroupMember>;
  categoriesMap: Map<string, Category>;
  txGroupsMap: Map<string, TransactionGroup>;
}): {
  sheetRows: StyledCell[][];
  legendStartRowIdx: number;
  legendCount: number;
} {
  const {
    year,
    group,
    members,
    validRangeTxs,
    membersMap,
    categoriesMap,
    txGroupsMap,
  } = params;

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
    categoriesMap,
    txGroupsMap,
  });

  const sheetRows: StyledCell[][] = [];

  const titleBanner: StyledCell[] = Array.from({ length: 17 }, (_, idx) =>
    textCell(idx === 0 ? `${group.name.toUpperCase()} — RATEIO ANUAL ${year}` : '', {
      font: { bold: true, sz: 13, color: { rgb: '111827' } },
      fill: { patternType: 'solid', fgColor: { rgb: 'FDE68A' } },
      alignment: { vertical: 'center', horizontal: 'left' },
    })
  );
  sheetRows.push(titleBanner);

  sheetRows.push([
    textCell('Descrição / Conta', {
      ...HEADER_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('Categoria', HEADER_STYLE),
    textCell('Na Conta de', HEADER_STYLE),
    textCell('Tipo', HEADER_STYLE),
    ...monthHeaders.map((h) => textCell(h, HEADER_STYLE)),
    textCell('Total Ano', HEADER_STYLE),
  ]);

  if (txRows.length === 0) {
    sheetRows.push([
      textCell('Nenhuma transação registrada neste ano', {
        font: { italic: true, color: { rgb: '6B7280' } },
      }),
      textCell(''),
      textCell('-'),
      textCell('-'),
      ...Array.from({ length: 12 }, () => currencyCell(null)),
      currencyCell(0),
    ]);
  } else {
    for (const row of txRows) {
      const memberColor = row.member?.color ?? '#6B7280';
      const tintRgb = blendHexWithWhite(memberColor, 0.2);
      const darkTextRgb = darkenHex(memberColor, 0.55);
      const memberLabel = row.member
        ? getMemberDisplayName(row.member, 'export')
        : '-';
      const rowTotal = round2(
        row.monthlyAmounts.reduce<number>((acc, val) => acc + (val ?? 0), 0)
      );

      sheetRows.push([
        textCell(row.description),
        textCell(row.categoryName, {
          alignment: { vertical: 'center', horizontal: 'center' },
        }),
        textCell(memberLabel, {
          font: { bold: true, color: { rgb: darkTextRgb } },
          fill: { patternType: 'solid', fgColor: { rgb: tintRgb } },
          alignment: { vertical: 'center', horizontal: 'center' },
        }),
        textCell(row.typeLabel, {
          alignment: { vertical: 'center', horizontal: 'center' },
        }),
        ...row.monthlyAmounts.map((val) => currencyCell(val)),
        currencyCell(rowTotal, { font: { bold: true } }),
      ]);
    }
  }

  const monthlyTotals = monthlySummaries.map((s) => s.totalAmount);
  const annualGroupTotal = round2(monthlyTotals.reduce((acc, v) => acc + v, 0));

  sheetRows.push([
    textCell('TOTAL DO GRUPO NO MÊS', {
      ...TOTAL_ROW_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('', TOTAL_ROW_STYLE),
    textCell('', TOTAL_ROW_STYLE),
    textCell('', TOTAL_ROW_STYLE),
    ...monthlyTotals.map((val) =>
      currencyCell(val, {
        ...TOTAL_ROW_STYLE,
        alignment: { vertical: 'center', horizontal: 'right' },
      })
    ),
    currencyCell(annualGroupTotal, {
      ...TOTAL_ROW_STYLE,
      alignment: { vertical: 'center', horizontal: 'right' },
    }),
  ]);

  sheetRows.push(Array.from({ length: 17 }, () => textCell('', { border: {} })));
  appendMemberSummaryRows(sheetRows, members, monthlySummaries, monthHeaders);
  sheetRows.push(Array.from({ length: 17 }, () => textCell('', { border: {} })));
  appendTransferRows(sheetRows, monthlySummaries, monthHeaders);
  sheetRows.push(Array.from({ length: 17 }, () => textCell('', { border: {} })));

  sheetRows.push([
    textCell('COMO LER OS CAMPOS', LEGEND_HEADER_STYLE),
    textCell('Explicação do cálculo', LEGEND_HEADER_STYLE),
    ...Array.from({ length: 15 }, () => textCell('', LEGEND_HEADER_STYLE)),
  ]);

  const legendStartRowIdx = sheetRows.length;
  for (const [term, explanation] of LEGEND_ENTRIES) {
    sheetRows.push([
      textCell(term, { font: { bold: true, sz: 10 } }),
      textCell(explanation, {
        font: { sz: 10, color: { rgb: '374151' } },
        alignment: { vertical: 'center', horizontal: 'left', wrapText: true },
      }),
      ...Array.from({ length: 15 }, () => textCell('')),
    ]);
  }

  return { sheetRows, legendStartRowIdx, legendCount: LEGEND_ENTRIES.length };
}
