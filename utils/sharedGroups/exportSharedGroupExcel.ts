import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import XLSX from 'xlsx-js-style';
import { and, asc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { db } from 'db/client';
import {
  categories,
  sharedGroupMembers,
  sharedGroups,
  transactionGroups,
  transactions,
  type Category,
  type SharedGroupMember,
  type Transaction,
  type TransactionGroup,
} from 'db/schema';
import { GroupTypeEnum, TransactionStatusEnum, TransactionTypeEnum } from 'types';
import { MONTH_SHORT } from 'utils/billingCycle';
import { PAYMENT_TYPE_OPTIONS } from 'utils/transactionLabels';
import {
  calculateMonthlyGroupSummary,
  getMemberDisplayName,
  isMemberActiveAt,
  round2,
} from 'utils/sharedGroups/sharedCalculations';

const CURRENCY_FORMAT = '"R$" #,##0.00;-"R$" #,##0.00;"R$" 0.00';
const SIGNED_CURRENCY_FORMAT = '+"R$" #,##0.00;-"R$" #,##0.00;"R$" 0.00';

interface CellStyle {
  font?: {
    bold?: boolean;
    italic?: boolean;
    sz?: number;
    color?: { rgb: string };
  };
  fill?: {
    patternType: 'solid';
    fgColor: { rgb: string };
  };
  alignment?: {
    horizontal?: 'left' | 'center' | 'right';
    vertical?: 'center';
    wrapText?: boolean;
  };
  border?: {
    top?: { style: 'thin' | 'medium'; color: { rgb: string } };
    bottom?: { style: 'thin' | 'medium'; color: { rgb: string } };
    left?: { style: 'thin' | 'medium'; color: { rgb: string } };
    right?: { style: 'thin' | 'medium'; color: { rgb: string } };
  };
}

interface StyledCell {
  t: 's' | 'n';
  v: string | number;
  z?: string;
  s?: CellStyle;
}

const THIN_BORDER_COLOR = 'E5E7EB';

const BASE_BORDER: CellStyle['border'] = {
  top: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  bottom: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  left: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  right: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
};

function normalizeHexRgb(hex: string | null | undefined, fallback = 'D4AF37'): string {
  if (!hex) return fallback;
  const clean = hex.replace('#', '').trim().toUpperCase();
  if (/^[0-9A-F]{6}$/.test(clean)) return clean;
  return fallback;
}

function blendHexWithWhite(hex: string, ratio = 0.18): string {
  const clean = normalizeHexRgb(hex);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const mix = (channel: number) =>
    Math.min(255, Math.max(0, Math.round(channel * ratio + 255 * (1 - ratio))))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `${mix(r)}${mix(g)}${mix(b)}`;
}

function darkenHex(hex: string, factor = 0.65): string {
  const clean = normalizeHexRgb(hex);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);

  const scale = (channel: number) =>
    Math.min(255, Math.max(0, Math.round(channel * factor)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `${scale(r)}${scale(g)}${scale(b)}`;
}

function textCell(value: string, style?: CellStyle): StyledCell {
  return {
    t: 's',
    v: value,
    s: {
      border: BASE_BORDER,
      alignment: { vertical: 'center', horizontal: 'left' },
      ...style,
    },
  };
}

function currencyCell(
  amount: number | null,
  style?: CellStyle,
  signed = false
): StyledCell {
  if (amount == null) {
    return {
      t: 's',
      v: '-',
      s: {
        border: BASE_BORDER,
        alignment: { vertical: 'center', horizontal: 'center' },
        font: { color: { rgb: '9CA3AF' } },
        ...style,
      },
    };
  }
  return {
    t: 'n',
    v: round2(amount),
    z: signed ? SIGNED_CURRENCY_FORMAT : CURRENCY_FORMAT,
    s: {
      border: BASE_BORDER,
      alignment: { vertical: 'center', horizontal: 'right' },
      ...style,
    },
  };
}

function slugifyFileName(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'grupo'
  );
}

interface YearTransactionRow {
  sortOrder: number;
  description: string;
  categoryName: string;
  member: SharedGroupMember | null;
  typeLabel: string;
  monthlyAmounts: (number | null)[];
}

function buildTransactionRowsForYear(params: {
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
 * Exports all valid shared group transactions within `[startYear .. endYear]` into a styled `.xlsx`
 * workbook with 1 worksheet per year, 12 month columns, per-person colored calculation blocks,
 * monthly transfer instructions, an explanatory legend, and launches the native OS Share Sheet.
 */
export async function exportSharedGroupExcel(params: {
  groupId: string;
  startYear: number;
  endYear: number;
  onBeforeShare?: () => void | Promise<void>;
}): Promise<{ fileName: string; yearCount: number; transactionCount: number }> {
  const { groupId, startYear, endYear, onBeforeShare } = params;
  if (startYear > endYear) {
    throw new Error('O ano inicial não pode ser maior que o ano final.');
  }

  const group = db.select().from(sharedGroups).where(eq(sharedGroups.id, groupId)).get();
  if (!group) {
    throw new Error('Grupo compartilhado não encontrado.');
  }

  const members = db
    .select()
    .from(sharedGroupMembers)
    .where(eq(sharedGroupMembers.groupId, groupId))
    .orderBy(asc(sharedGroupMembers.createdAt))
    .all();

  const membersMap = new Map(members.map((m) => [m.id, m]));
  const allCats = db.select().from(categories).all();
  const categoriesMap = new Map(allCats.map((c) => [c.id, c]));

  const rangeStartTs = new Date(startYear, 0, 1, 0, 0, 0, 0).getTime();
  const rangeEndTs = new Date(endYear, 11, 31, 23, 59, 59, 999).getTime();

  const rawTxs = db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.sharedGroupId, groupId),
        ne(transactions.status, TransactionStatusEnum.Cancelled),
        gte(transactions.date, rangeStartTs),
        lte(transactions.date, rangeEndTs)
      )
    )
    .orderBy(asc(transactions.date))
    .all();

  const referencedTxGroupIds = Array.from(
    new Set(
      rawTxs
        .map((t) => t.transactionGroupId)
        .filter((gid): gid is string => Boolean(gid))
    )
  );
  const relevantTxGroups =
    referencedTxGroupIds.length > 0
      ? db
          .select()
          .from(transactionGroups)
          .where(inArray(transactionGroups.id, referencedTxGroupIds))
          .all()
      : [];
  const txGroupsMap = new Map(relevantTxGroups.map((g) => [g.id, g]));

  const validRangeTxs = rawTxs.filter((tx) => {
    if (!tx.sharedMemberId) return true;
    const member = membersMap.get(tx.sharedMemberId);
    if (!member) return false;
    return isMemberActiveAt(member, tx.date);
  });

  const workbook = XLSX.utils.book_new();
  let exportedYearCount = 0;

  const headerStyle: CellStyle = {
    font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
    fill: { patternType: 'solid', fgColor: { rgb: '1F2937' } },
    alignment: { vertical: 'center', horizontal: 'center' },
    border: BASE_BORDER,
  };

  const sectionHeaderStyle: CellStyle = {
    font: { bold: true, sz: 11, color: { rgb: '111827' } },
    fill: { patternType: 'solid', fgColor: { rgb: 'F3F4F6' } },
    alignment: { vertical: 'center', horizontal: 'center' },
    border: {
      top: { style: 'medium', color: { rgb: '9CA3AF' } },
      bottom: { style: 'medium', color: { rgb: '9CA3AF' } },
      left: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
      right: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
    },
  };

  const totalRowStyle: CellStyle = {
    font: { bold: true, sz: 11, color: { rgb: '111827' } },
    fill: { patternType: 'solid', fgColor: { rgb: 'FEF3C7' } },
    border: {
      top: { style: 'medium', color: { rgb: 'D97706' } },
      bottom: { style: 'medium', color: { rgb: 'D97706' } },
      left: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
      right: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
    },
  };

  for (let year = startYear; year <= endYear; year++) {
    const yy = String(year).slice(-2);
    const monthHeaders = MONTH_SHORT.map((label) => `${label}/${yy}`);
    const yearStart = new Date(year, 0, 1, 0, 0, 0, 0).getTime();
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999).getTime();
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
      textCell('Descrição / Conta', { ...headerStyle, alignment: { vertical: 'center', horizontal: 'left' } }),
      textCell('Categoria', headerStyle),
      textCell('Na Conta de', headerStyle),
      textCell('Tipo', headerStyle),
      ...monthHeaders.map((h) => textCell(h, headerStyle)),
      textCell('Total Ano', headerStyle),
    ]);

    if (txRows.length === 0) {
      const emptyRow: StyledCell[] = [
        textCell('Nenhuma transação registrada neste ano', {
          font: { italic: true, color: { rgb: '6B7280' } },
        }),
        textCell(''),
        textCell('-'),
        textCell('-'),
        ...Array.from({ length: 12 }, () => currencyCell(null)),
        currencyCell(0),
      ];
      sheetRows.push(emptyRow);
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
    const annualGroupTotal = round2(
      monthlyTotals.reduce((acc, v) => acc + v, 0)
    );

    sheetRows.push([
      textCell('TOTAL DO GRUPO NO MÊS', {
        ...totalRowStyle,
        alignment: { vertical: 'center', horizontal: 'left' },
      }),
      textCell('', totalRowStyle),
      textCell('', totalRowStyle),
      textCell('', totalRowStyle),
      ...monthlyTotals.map((val) =>
        currencyCell(val, {
          ...totalRowStyle,
          alignment: { vertical: 'center', horizontal: 'right' },
        })
      ),
      currencyCell(annualGroupTotal, {
        ...totalRowStyle,
        alignment: { vertical: 'center', horizontal: 'right' },
      }),
    ]);

    sheetRows.push(Array.from({ length: 17 }, () => textCell('', { border: {} })));

    sheetRows.push([
      textCell('Pessoa', {
        ...sectionHeaderStyle,
        alignment: { vertical: 'center', horizontal: 'left' },
      }),
      textCell('Métrica', {
        ...sectionHeaderStyle,
        alignment: { vertical: 'center', horizontal: 'left' },
      }),
      textCell('', sectionHeaderStyle),
      textCell('', sectionHeaderStyle),
      ...monthHeaders.map((h) => textCell(h, sectionHeaderStyle)),
      textCell('Total Ano', sectionHeaderStyle),
    ]);

    for (const member of members) {
      const personName = getMemberDisplayName(member, 'export');
      const tintSoft = blendHexWithWhite(member.color, 0.14);
      const tintStrong = blendHexWithWhite(member.color, 0.26);
      const personTextRgb = darkenHex(member.color, 0.55);

      const basePersonCellStyle: CellStyle = {
        fill: { patternType: 'solid', fgColor: { rgb: tintSoft } },
        border: BASE_BORDER,
      };

      const boldPersonCellStyle: CellStyle = {
        fill: { patternType: 'solid', fgColor: { rgb: tintStrong } },
        font: { bold: true },
        border: {
          ...BASE_BORDER,
          bottom: { style: 'medium', color: { rgb: normalizeHexRgb(member.color) } },
        },
      };

      const pctCells: StyledCell[] = monthlySummaries.map((s) => {
        const ms = s.memberSummaries.find((it) => it.member.id === member.id);
        if (!ms || !ms.isActiveInMonth) {
          return textCell('Arquivado', {
            ...basePersonCellStyle,
            font: { italic: true, color: { rgb: '6B7280' } },
            alignment: { vertical: 'center', horizontal: 'center' },
          });
        }
        return textCell(
          `${ms.effectivePercentage.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}%`,
          {
            ...basePersonCellStyle,
            alignment: { vertical: 'center', horizontal: 'right' },
          }
        );
      });

      sheetRows.push([
        textCell(personName, {
          ...basePersonCellStyle,
          font: { bold: true, color: { rgb: personTextRgb } },
        }),
        textCell('% Vigente', basePersonCellStyle),
        textCell('', basePersonCellStyle),
        textCell('', basePersonCellStyle),
        ...pctCells,
        textCell('-', {
          ...basePersonCellStyle,
          alignment: { vertical: 'center', horizontal: 'center' },
        }),
      ]);

      let annualPaid = 0;
      const paidCells = monthlySummaries.map((s) => {
        const ms = s.memberSummaries.find((it) => it.member.id === member.id);
        if (!ms || !ms.isActiveInMonth) {
          return currencyCell(null, basePersonCellStyle);
        }
        annualPaid += ms.paidAmount;
        return currencyCell(ms.paidAmount, basePersonCellStyle);
      });

      sheetRows.push([
        textCell(personName, {
          ...basePersonCellStyle,
          font: { bold: true, color: { rgb: personTextRgb } },
        }),
        textCell('Já pagou na conta', basePersonCellStyle),
        textCell('', basePersonCellStyle),
        textCell('', basePersonCellStyle),
        ...paidCells,
        currencyCell(round2(annualPaid), {
          ...basePersonCellStyle,
          font: { bold: true },
        }),
      ]);

      let annualQuota = 0;
      const quotaCells = monthlySummaries.map((s) => {
        const ms = s.memberSummaries.find((it) => it.member.id === member.id);
        if (!ms || !ms.isActiveInMonth) {
          return currencyCell(null, basePersonCellStyle);
        }
        annualQuota += ms.quotaAmount;
        return currencyCell(ms.quotaAmount, basePersonCellStyle);
      });

      sheetRows.push([
        textCell(personName, {
          ...basePersonCellStyle,
          font: { bold: true, color: { rgb: personTextRgb } },
        }),
        textCell('Deveria pagar (Cota)', basePersonCellStyle),
        textCell('', basePersonCellStyle),
        textCell('', basePersonCellStyle),
        ...quotaCells,
        currencyCell(round2(annualQuota), {
          ...basePersonCellStyle,
          font: { bold: true },
        }),
      ]);

      let annualNet = 0;
      const netCells = monthlySummaries.map((s) => {
        const ms = s.memberSummaries.find((it) => it.member.id === member.id);
        if (!ms || !ms.isActiveInMonth) {
          return currencyCell(null, boldPersonCellStyle);
        }
        annualNet += ms.netBalance;
        const netColor =
          ms.netBalance > 0.009
            ? '15803D'
            : ms.netBalance < -0.009
              ? 'B91C1C'
              : '374151';
        return currencyCell(
          ms.netBalance,
          {
            ...boldPersonCellStyle,
            font: { bold: true, color: { rgb: netColor } },
          },
          true
        );
      });

      const annualNetRounded = round2(annualNet);
      const annualNetColor =
        annualNetRounded > 0.009
          ? '15803D'
          : annualNetRounded < -0.009
            ? 'B91C1C'
            : '374151';

      sheetRows.push([
        textCell(personName, {
          ...boldPersonCellStyle,
          font: { bold: true, color: { rgb: personTextRgb } },
        }),
        textCell('Saldo (Pago - Cota)', boldPersonCellStyle),
        textCell('', boldPersonCellStyle),
        textCell('', boldPersonCellStyle),
        ...netCells,
        currencyCell(
          annualNetRounded,
          {
            ...boldPersonCellStyle,
            font: { bold: true, color: { rgb: annualNetColor } },
          },
          true
        ),
      ]);
    }

    sheetRows.push(Array.from({ length: 17 }, () => textCell('', { border: {} })));

    sheetRows.push([
      textCell('PARA QUEM ENVIAR', {
        ...sectionHeaderStyle,
        alignment: { vertical: 'center', horizontal: 'left' },
      }),
      textCell('De (Quem envia)', sectionHeaderStyle),
      textCell('Para (Quem recebe)', sectionHeaderStyle),
      textCell('', sectionHeaderStyle),
      ...monthHeaders.map((h) => textCell(h, sectionHeaderStyle)),
      textCell('Total Ano', sectionHeaderStyle),
    ]);

    const pairKeysSet = new Set<string>();
    const pairMeta = new Map<
      string,
      { from: SharedGroupMember; to: SharedGroupMember }
    >();
    for (const s of monthlySummaries) {
      for (const tr of s.transfers) {
        const key = `${tr.fromMember.id}::${tr.toMember.id}`;
        if (!pairKeysSet.has(key)) {
          pairKeysSet.add(key);
          pairMeta.set(key, { from: tr.fromMember, to: tr.toMember });
        }
      }
    }

    if (pairKeysSet.size === 0) {
      sheetRows.push([
        textCell('Nenhuma transferência pendente neste ano', {
          font: { italic: true, color: { rgb: '6B7280' } },
        }),
        textCell('-'),
        textCell('-'),
        textCell(''),
        ...Array.from({ length: 12 }, () => currencyCell(null)),
        currencyCell(0),
      ]);
    } else {
      for (const pairKey of Array.from(pairKeysSet)) {
        const meta = pairMeta.get(pairKey);
        if (!meta) continue;
        const fromName = getMemberDisplayName(meta.from, 'export');
        const toName = getMemberDisplayName(meta.to, 'export');
        const fromTint = blendHexWithWhite(meta.from.color, 0.22);
        const fromDark = darkenHex(meta.from.color, 0.55);
        const toTint = blendHexWithWhite(meta.to.color, 0.22);
        const toDark = darkenHex(meta.to.color, 0.55);

        let annualTransferSum = 0;
        const monthTransferCells = monthlySummaries.map((s) => {
          const found = s.transfers.find(
            (t) =>
              t.fromMember.id === meta.from.id && t.toMember.id === meta.to.id
          );
          if (!found || found.amount < 0.01) {
            return currencyCell(null);
          }
          annualTransferSum += found.amount;
          return currencyCell(found.amount, { font: { bold: true } });
        });

        sheetRows.push([
          textCell('Transferência do mês'),
          textCell(fromName, {
            font: { bold: true, color: { rgb: fromDark } },
            fill: { patternType: 'solid', fgColor: { rgb: fromTint } },
            alignment: { vertical: 'center', horizontal: 'center' },
          }),
          textCell(toName, {
            font: { bold: true, color: { rgb: toDark } },
            fill: { patternType: 'solid', fgColor: { rgb: toTint } },
            alignment: { vertical: 'center', horizontal: 'center' },
          }),
          textCell(''),
          ...monthTransferCells,
          currencyCell(round2(annualTransferSum), { font: { bold: true } }),
        ]);
      }
    }

    sheetRows.push(Array.from({ length: 17 }, () => textCell('', { border: {} })));

    const legendHeaderStyle: CellStyle = {
      font: { bold: true, sz: 10, color: { rgb: '374151' } },
      fill: { patternType: 'solid', fgColor: { rgb: 'E5E7EB' } },
      border: BASE_BORDER,
    };

    sheetRows.push([
      textCell('COMO LER OS CAMPOS', legendHeaderStyle),
      textCell('Explicação do cálculo', legendHeaderStyle),
      ...Array.from({ length: 15 }, () => textCell('', legendHeaderStyle)),
    ]);

    const legendEntries: [string, string][] = [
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

    const legendStartRowIdx = sheetRows.length;
    for (const [term, explanation] of legendEntries) {
      sheetRows.push([
        textCell(term, { font: { bold: true, sz: 10 } }),
        textCell(explanation, {
          font: { sz: 10, color: { rgb: '374151' } },
          alignment: { vertical: 'center', horizontal: 'left', wrapText: true },
        }),
        ...Array.from({ length: 15 }, () => textCell('')),
      ]);
    }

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
      ...legendEntries.map((_, idx) => ({
        s: { r: legendStartRowIdx + idx, c: 1 },
        e: { r: legendStartRowIdx + idx, c: 16 },
      })),
    ];

    XLSX.utils.book_append_sheet(workbook, ws, String(year));
    exportedYearCount += 1;
  }

  const slug = slugifyFileName(group.name);
  const yearSuffix =
    startYear === endYear ? `${startYear}` : `${startYear}-${endYear}`;
  const fileName = `rateio-${slug}-${yearSuffix}.xlsx`;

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

    return {
      fileName,
      yearCount: exportedYearCount,
      transactionCount: validRangeTxs.length,
    };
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
    dialogTitle: `Compartilhar Rateio — ${group.name}`,
    UTI: 'org.openxmlformats.spreadsheetml.sheet',
  });

  return {
    fileName,
    yearCount: exportedYearCount,
    transactionCount: validRangeTxs.length,
  };
}
