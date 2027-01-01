import { round2 } from 'utils/sharedGroups/splits';
import {
  BASE_BORDER,
  CURRENCY_FORMAT,
  SIGNED_CURRENCY_FORMAT,
  type CellStyle,
  type StyledCell,
} from './styles';

/**
 * Builds a styled text cell with default thin borders and left-aligned vertical centering.
 */
export function textCell(value: string, style?: CellStyle): StyledCell {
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

/**
 * Builds a styled currency cell, rendering `'-'` for null amounts.
 */
export function currencyCell(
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
