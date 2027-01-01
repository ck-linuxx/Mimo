import type { SharedGroupMember } from 'db/schema';
import type { SharedGroupMonthlyResult } from 'types';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import { round2 } from 'utils/sharedGroups/splits';
import { currencyCell, textCell } from './cells';
import {
  BASE_BORDER,
  blendHexWithWhite,
  darkenHex,
  normalizeHexRgb,
  SECTION_HEADER_STYLE,
  type CellStyle,
  type StyledCell,
} from './styles';

/**
 * Appends per-member percentage, paid, quota, and net balance rows for all 12 months.
 */
export function appendMemberSummaryRows(
  sheetRows: StyledCell[][],
  members: SharedGroupMember[],
  monthlySummaries: SharedGroupMonthlyResult[],
  monthHeaders: string[]
): void {
  sheetRows.push([
    textCell('Pessoa', {
      ...SECTION_HEADER_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('Métrica', {
      ...SECTION_HEADER_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('', SECTION_HEADER_STYLE),
    textCell('', SECTION_HEADER_STYLE),
    ...monthHeaders.map((h) => textCell(h, SECTION_HEADER_STYLE)),
    textCell('Total Ano', SECTION_HEADER_STYLE),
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
}

/**
 * Appends monthly settlement transfer instructions (`PARA QUEM ENVIAR`) to the sheet rows.
 */
export function appendTransferRows(
  sheetRows: StyledCell[][],
  monthlySummaries: SharedGroupMonthlyResult[],
  monthHeaders: string[]
): void {
  sheetRows.push([
    textCell('PARA QUEM ENVIAR', {
      ...SECTION_HEADER_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('De (Quem envia)', SECTION_HEADER_STYLE),
    textCell('Para (Quem recebe)', SECTION_HEADER_STYLE),
    textCell('', SECTION_HEADER_STYLE),
    ...monthHeaders.map((h) => textCell(h, SECTION_HEADER_STYLE)),
    textCell('Total Ano', SECTION_HEADER_STYLE),
  ]);

  const pairKeysSet = new Set<string>();
  const pairMeta = new Map<string, { from: SharedGroupMember; to: SharedGroupMember }>();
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
    return;
  }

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
        (t) => t.fromMember.id === meta.from.id && t.toMember.id === meta.to.id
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
