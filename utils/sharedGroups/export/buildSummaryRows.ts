import type { SharedGroupMember } from 'db/schema';
import type { SharedGroupMonthlyResult } from 'types';
import { getMemberDisplayName } from 'utils/sharedGroups/members';
import { round2 } from 'utils/number';
import { currencyCell, textCell } from './cells';
import {
  blendHexWithWhite,
  darkenHex,
  HEADER_STYLE,
  TOTAL_COL_CELL_STYLE,
  TOTAL_COL_HEADER_STYLE,
  type StyledCell,
} from './styles';

/**
 * Appends monthly settlement transfer instructions (`PARA QUEM ENVIAR`) to the 16-column sheet.
 */
export function appendTransferRows(
  sheetRows: StyledCell[][],
  monthlySummaries: SharedGroupMonthlyResult[],
  monthHeaders: string[],
  year: number
): void {
  sheetRows.push([
    textCell('PARA QUEM ENVIAR', {
      ...HEADER_STYLE,
      alignment: { vertical: 'center', horizontal: 'left' },
    }),
    textCell('De (Quem envia)', HEADER_STYLE),
    textCell('Para (Quem recebe)', HEADER_STYLE),
    ...monthHeaders.map((h) => textCell(h, HEADER_STYLE)),
    textCell(`Total ${year}`, TOTAL_COL_HEADER_STYLE),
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
      textCell('-', { alignment: { vertical: 'center', horizontal: 'center' } }),
      textCell('-', { alignment: { vertical: 'center', horizontal: 'center' } }),
      ...Array.from({ length: 12 }, () => currencyCell(null)),
      currencyCell(0, TOTAL_COL_CELL_STYLE),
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
      ...monthTransferCells,
      currencyCell(round2(annualTransferSum), TOTAL_COL_CELL_STYLE),
    ]);
  }
}
