import { DecimalPrecision, GoldPiece, GoldSummary } from '../types';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export const STANDARD_PURITY = 750;
export const MIN_PURITY = 100;
export const MAX_PURITY = 1000;
export const MAX_WEIGHT = 100000;

export const COMMON_PURITIES = [700, 710, 720, 730, 735, 740, 745, 750, 916, 995];

/**
 * Converts Persian/Arabic numerals to ASCII digits and normalizes
 * common Persian keyboard decimal separators (٫ , /) to a period.
 */
export function normalizeNumericInput(raw: string): string {
  let result = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const pIdx = PERSIAN_DIGITS.indexOf(ch);
    if (pIdx !== -1) {
      result += String(pIdx);
      continue;
    }
    const aIdx = ARABIC_DIGITS.indexOf(ch);
    if (aIdx !== -1) {
      result += String(aIdx);
      continue;
    }
    if (ch === '٫' || ch === ',' || ch === '/' || ch === '،') {
      result += '.';
      continue;
    }
    if (ch === ' ' || ch === '\u200c') {
      continue;
    }
    result += ch;
  }
  return result;
}

/**
 * Filters live text input to allow only digits and at most one decimal dot.
 */
export function sanitizeDecimalKeystroke(raw: string): string {
  const normalized = normalizeNumericInput(raw);
  let seenDot = false;
  let cleaned = '';
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (ch >= '0' && ch <= '9') {
      cleaned += ch;
    } else if (ch === '.' && !seenDot) {
      seenDot = true;
      cleaned += ch;
    }
  }
  return cleaned;
}

export function parsePositiveDecimal(raw: string): number | null {
  const normalized = normalizeNumericInput(raw).trim();
  if (!normalized || normalized === '.') {
    return null;
  }
  if (!/^\d*\.?\d+$/.test(normalized) && !/^\d+\.?\d*$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value;
}

export function validateWeight(raw: string): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: 'وزن را وارد کنید.' };
  }
  const value = parsePositiveDecimal(trimmed);
  if (value === null) {
    return { value: null, error: 'وزن باید عددی بزرگ‌تر از صفر باشد.' };
  }
  if (value > MAX_WEIGHT) {
    return { value: null, error: `وزن نباید بیشتر از ${MAX_WEIGHT.toLocaleString('en-US')} گرم باشد.` };
  }
  return { value, error: null };
}

export function validatePurity(raw: string): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: 'عیار را وارد کنید.' };
  }
  const value = parsePositiveDecimal(trimmed);
  if (value === null) {
    return { value: null, error: 'عیار باید عددی بزرگ‌تر از صفر باشد.' };
  }
  if (value > MAX_PURITY) {
    return { value: null, error: 'عیار نمی‌تواند بیشتر از 1000 باشد.' };
  }
  if (value < MIN_PURITY) {
    return {
      value: null,
      error: 'عیار را در مقیاس 100 تا 1000 وارد کنید (مثلاً 745 یا 750).',
    };
  }
  return { value, error: null };
}

export function calcEquivalent750(weight: number, purity: number): number {
  return (weight * purity) / STANDARD_PURITY;
}

export function summarizePieces(pieces: GoldPiece[]): GoldSummary {
  if (pieces.length === 0) {
    return {
      count: 0,
      totalWeight: 0,
      totalWeight750: 0,
      avgPurity: 0,
      totalDiff: 0,
    };
  }
  let totalWeight = 0;
  let totalWeightedPurity = 0;
  for (let i = 0; i < pieces.length; i += 1) {
    const p = pieces[i];
    totalWeight += p.weight;
    totalWeightedPurity += p.weight * p.purity;
  }
  const totalWeight750 = totalWeightedPurity / STANDARD_PURITY;
  const avgPurity = totalWeight > 0 ? totalWeightedPurity / totalWeight : 0;
  const totalDiff = totalWeight750 - totalWeight;

  return {
    count: pieces.length,
    totalWeight,
    totalWeight750,
    avgPurity,
    totalDiff,
  };
}

export function formatWeight(value: number, precision: DecimalPrecision): string {
  const safe = Math.abs(value) < 1e-9 ? 0 : value;
  return safe.toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

export function formatSignedWeight(value: number, precision: DecimalPrecision): string {
  const threshold = precision === 3 ? 0.0005 : 0.005;
  if (Math.abs(value) < threshold) {
    return (0).toFixed(precision);
  }
  const sign = value > 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  })}`;
}

export function formatPurity(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) {
    return String(rounded);
  }
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

export function formatAvgPurity(value: number): string {
  if (!value || Math.abs(value) < 1e-9) {
    return '0.00';
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPersianDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function buildSummaryText(
  pieces: GoldPiece[],
  summary: GoldSummary,
  precision: DecimalPrecision
): string {
  const lines: string[] = [];
  lines.push('محاسبه وزن معادل ۷۵۰ طلای آبشده');
  lines.push(`تاریخ: ${formatPersianDate()}`);
  lines.push('────────────────────');

  pieces.forEach((piece, index) => {
    const eq = calcEquivalent750(piece.weight, piece.purity);
    const noteSuffix = piece.note.trim() ? ` (${piece.note.trim()})` : '';
    lines.push(
      `${index + 1}. وزن ${formatWeight(piece.weight, precision)} | عیار ${formatPurity(piece.purity)} ← معادل 750: ${formatWeight(eq, precision)} گرم${noteSuffix}`
    );
  });

  lines.push('────────────────────');
  lines.push(`تعداد قطعات: ${summary.count}`);
  lines.push(`جمع وزن ناخالص: ${formatWeight(summary.totalWeight, precision)} گرم`);
  lines.push(`میانگین وزنی عیار: ${formatAvgPurity(summary.avgPurity)}`);
  lines.push(`اختلاف با 750: ${formatSignedWeight(summary.totalDiff, precision)} گرم`);
  lines.push(`جمع وزن معادل 750: ${formatWeight(summary.totalWeight750, precision)} گرم`);
  return lines.join('\n');
}

function escapeCsvCell(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildCsvContent(
  pieces: GoldPiece[],
  summary: GoldSummary,
  precision: DecimalPrecision
): string {
  const headers = [
    'ردیف',
    'وزن ناخالص (گرم)',
    'عیار (از 1000)',
    'وزن معادل 750 (گرم)',
    'اختلاف با 750 (گرم)',
    'یادداشت',
  ];

  const rows = pieces.map((piece, index) => {
    const eq = calcEquivalent750(piece.weight, piece.purity);
    const diff = eq - piece.weight;
    return [
      String(index + 1),
      piece.weight.toFixed(precision),
      formatPurity(piece.purity),
      eq.toFixed(precision),
      diff.toFixed(precision),
      escapeCsvCell(piece.note.trim()),
    ].join(',');
  });

  const totalRow = [
    'جمع کل',
    summary.totalWeight.toFixed(precision),
    formatAvgPurity(summary.avgPurity),
    summary.totalWeight750.toFixed(precision),
    summary.totalDiff.toFixed(precision),
    escapeCsvCell(`${summary.count} قطعه`),
  ].join(',');

  // Prefix UTF-8 BOM so Excel renders Persian text cleanly.
  return '\uFEFF' + [headers.join(','), ...rows, totalRow].join('\r\n');
}
