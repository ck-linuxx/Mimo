export const CURRENCY_FORMAT = '"R$" #,##0.00;-"R$" #,##0.00;"R$" 0.00';
export const SIGNED_CURRENCY_FORMAT = '+"R$" #,##0.00;-"R$" #,##0.00;"R$" 0.00';
export const THIN_BORDER_COLOR = 'E5E7EB';

export interface CellStyle {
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

export interface StyledCell {
  t: 's' | 'n';
  v: string | number;
  z?: string;
  s?: CellStyle;
}

export const BASE_BORDER: CellStyle['border'] = {
  top: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  bottom: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  left: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  right: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
};

export const HEADER_STYLE: CellStyle = {
  font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '1E3A8A' } },
  alignment: { vertical: 'center', horizontal: 'center' },
  border: BASE_BORDER,
};

export const TOTAL_COL_HEADER_STYLE: CellStyle = {
  font: { bold: true, sz: 11, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '5B21B6' } },
  alignment: { vertical: 'center', horizontal: 'center' },
  border: BASE_BORDER,
};

export const TOTAL_COL_CELL_STYLE: CellStyle = {
  font: { bold: true, color: { rgb: '111827' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'DDD6FE' } },
  alignment: { vertical: 'center', horizontal: 'right' },
  border: BASE_BORDER,
};

export const SECTION_HEADER_STYLE: CellStyle = {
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

export const TOTAL_ROW_STYLE: CellStyle = {
  font: { bold: true, sz: 11, color: { rgb: '111827' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'FDE68A' } },
  border: {
    top: { style: 'medium', color: { rgb: 'D97706' } },
    bottom: { style: 'medium', color: { rgb: 'D97706' } },
    left: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
    right: { style: 'thin', color: { rgb: THIN_BORDER_COLOR } },
  },
};

export const LEGEND_HEADER_STYLE: CellStyle = {
  font: { bold: true, sz: 10, color: { rgb: '374151' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'E5E7EB' } },
  border: BASE_BORDER,
};

/**
 * Normalizes a CSS hex color string into an uppercase 6-character RGB string.
 */
export function normalizeHexRgb(hex: string | null | undefined, fallback = 'D4AF37'): string {
  if (!hex) return fallback;
  const clean = hex.replace('#', '').trim().toUpperCase();
  if (/^[0-9A-F]{6}$/.test(clean)) return clean;
  return fallback;
}

/**
 * Blends a hex color with white by `ratio` (0 = pure white, 1 = original color).
 */
export function blendHexWithWhite(hex: string, ratio = 0.18): string {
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

/**
 * Darkens a hex color by scaling each RGB channel by `factor`.
 */
export function darkenHex(hex: string, factor = 0.65): string {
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
