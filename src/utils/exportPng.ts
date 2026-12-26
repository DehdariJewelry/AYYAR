import { DecimalPrecision, GoldPiece, GoldSummary } from '../types';
import {
  calcEquivalent750,
  formatAvgPurity,
  formatPersianDate,
  formatPurity,
  formatSignedWeight,
  formatWeight,
} from './gold';

const FONT_FAMILY = '"Vazirmatn", ui-sans-serif, system-ui, sans-serif';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 0 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

export async function generateReceiptPngBlob(
  pieces: GoldPiece[],
  summary: GoldSummary,
  precision: DecimalPrecision
): Promise<Blob> {
  if (document.fonts && typeof document.fonts.ready === 'object') {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with fallback font if font readiness fails.
    }
  }

  const width = 960;
  const padX = 40;
  const padTop = 38;
  const padBottom = 34;
  const contentW = width - padX * 2; // 880

  const headerH = 56;
  const gapAfterHeader = 20;
  const summaryH = 122;
  const gapAfterSummary = 24;
  const tableHeaderH = 44;
  const rowH = 42;
  const tableFooterH = 48;
  const tableH = tableHeaderH + pieces.length * rowH + tableFooterH;
  const gapAfterTable = 20;
  const footerH = 26;

  const height =
    padTop +
    headerH +
    gapAfterHeader +
    summaryH +
    gapAfterSummary +
    tableH +
    gapAfterTable +
    footerH +
    padBottom;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context is not available');
  }

  ctx.scale(scale, scale);

  // Canvas background
  ctx.fillStyle = '#F6F5F2';
  ctx.fillRect(0, 0, width, height);

  // Top Header
  const headerBottomY = padTop + headerH;
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#18181B';
  ctx.font = `700 22px ${FONT_FAMILY}`;
  ctx.textAlign = 'right';
  ctx.fillText('صورت‌حساب وزن معادل ۷۵۰ طلای آبشده', width - padX, padTop + 18);

  ctx.fillStyle = '#6B665E';
  ctx.font = `400 13px ${FONT_FAMILY}`;
  ctx.fillText(`تاریخ صدور: ${formatPersianDate()}`, width - padX, padTop + 42);

  ctx.fillStyle = '#8F5E0E';
  ctx.font = `600 14px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText('محاسبه‌گر آبشده ۷۵۰', padX, padTop + 26);

  ctx.strokeStyle = '#DCD9D0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, headerBottomY);
  ctx.lineTo(width - padX, headerBottomY);
  ctx.stroke();

  // Summary Strip
  const sumY = headerBottomY + gapAfterHeader;
  drawRoundedRect(ctx, padX, sumY, contentW, summaryH, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E5E3DC';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle tinted background for dominant right cell
  ctx.save();
  drawRoundedRect(ctx, padX, sumY, contentW, summaryH, 12);
  ctx.clip();
  const c1W = 310;
  const c2W = 190;
  const c3W = 170;
  const c4W = contentW - c1W - c2W - c3W; // 210
  ctx.fillStyle = '#FCFBF9';
  ctx.fillRect(width - padX - c1W, sumY, c1W, summaryH);
  ctx.restore();

  // Vertical hairline dividers (RTL order: right to left)
  const div1X = width - padX - c1W;
  const div2X = div1X - c2W;
  const div3X = div2X - c3W;
  ctx.strokeStyle = '#ECEAE3';
  ctx.lineWidth = 1;
  [div1X, div2X, div3X].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, sumY);
    ctx.lineTo(x, sumY + summaryH);
    ctx.stroke();
  });

  const diffThreshold = precision === 3 ? 0.0005 : 0.005;
  const isTotalPos = summary.totalDiff > diffThreshold;
  const isTotalNeg = summary.totalDiff < -diffThreshold;
  const totalDiffColor = isTotalPos ? '#166534' : isTotalNeg ? '#991B1B' : '#57534E';
  const totalDiffLabel = isTotalPos
    ? 'مازاد نسبت به ۷۵۰'
    : isTotalNeg
      ? 'کسری نسبت به ۷۵۰'
      : 'برابر با ۷۵۰';

  // Cell 1: Total 750 Equivalent (Rightmost / Dominant)
  const c1Right = width - padX - 24;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#57534E';
  ctx.font = `500 13px ${FONT_FAMILY}`;
  ctx.fillText('مجموع وزن معادل ۷۵۰', c1Right, sumY + 30);

  const eqText = formatWeight(summary.totalWeight750, precision);
  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#18181B';
  ctx.font = `700 34px ${FONT_FAMILY}`;
  const eqWidth = ctx.measureText(eqText).width;
  ctx.fillText(eqText, c1Right, sumY + 68);

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8F5E0E';
  ctx.font = `600 13px ${FONT_FAMILY}`;
  ctx.fillText('گرم', c1Right - eqWidth - 8, sumY + 72);

  ctx.fillStyle = '#6B665E';
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.fillText(`${summary.count} قطعه ثبت‌شده · بر پایه عیار ۷۵۰`, c1Right, sumY + 99);

  // Cell 2: Gross Weight
  const c2Right = div1X - 20;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6B665E';
  ctx.font = `500 12px ${FONT_FAMILY}`;
  ctx.fillText('جمع وزن ناخالص', c2Right, sumY + 32);

  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#18181B';
  ctx.font = `600 22px ${FONT_FAMILY}`;
  const grossText = formatWeight(summary.totalWeight, precision);
  const grossW = ctx.measureText(grossText).width;
  ctx.fillText(grossText, c2Right, sumY + 66);

  ctx.direction = 'rtl';
  ctx.fillStyle = '#78716C';
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.fillText('گرم', c2Right - grossW - 6, sumY + 68);
  ctx.fillText('وزن واقعی روی ترازو', c2Right, sumY + 96);

  // Cell 3: Weighted Average Purity
  const c3Right = div2X - 20;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6B665E';
  ctx.font = `500 12px ${FONT_FAMILY}`;
  ctx.fillText('میانگین وزنی عیار', c3Right, sumY + 32);

  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#18181B';
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillText(formatAvgPurity(summary.avgPurity), c3Right, sumY + 66);

  ctx.direction = 'rtl';
  ctx.fillStyle = '#78716C';
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.fillText('از مقیاس ۱۰۰۰', c3Right, sumY + 96);

  // Cell 4: Difference vs 750
  const c4Right = div3X - 20;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6B665E';
  ctx.font = `500 12px ${FONT_FAMILY}`;
  ctx.fillText('اختلاف با وزن ناخالص', c4Right, sumY + 32);

  const diffText = formatSignedWeight(summary.totalDiff, precision);
  ctx.direction = 'ltr';
  ctx.textAlign = 'right';
  ctx.fillStyle = totalDiffColor;
  ctx.font = `600 22px ${FONT_FAMILY}`;
  const diffW = ctx.measureText(diffText).width;
  ctx.fillText(diffText, c4Right, sumY + 66);

  ctx.direction = 'rtl';
  ctx.fillStyle = '#78716C';
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.fillText('گرم', c4Right - diffW - 6, sumY + 68);
  ctx.fillStyle = totalDiffColor;
  ctx.fillText(totalDiffLabel, c4Right, sumY + 96);

  // Table Container
  const tblY = sumY + summaryH + gapAfterSummary;
  ctx.save();
  drawRoundedRect(ctx, padX, tblY, contentW, tableH, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.clip();

  // Columns defined right-to-left (total 880px)
  const colRight = width - padX;
  const cols = {
    idx: { r: colRight - 18, l: colRight - 64 },
    weight: { r: colRight - 64 - 16, l: colRight - 64 - 170 },
    purity: { r: colRight - 234 - 16, l: colRight - 234 - 115 },
    eq750: { r: colRight - 349 - 16, l: colRight - 349 - 185 },
    diff: { r: colRight - 534 - 16, l: colRight - 534 - 140 },
    note: { r: colRight - 674 - 16, l: padX + 16 },
  };
  void c4W;

  // Table Header Background
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(padX, tblY, contentW, tableHeaderH);

  ctx.strokeStyle = '#E5E3DC';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, tblY + tableHeaderH);
  ctx.lineTo(width - padX, tblY + tableHeaderH);
  ctx.stroke();

  // Table Header Labels
  const thY = tblY + tableHeaderH / 2;
  ctx.direction = 'rtl';
  ctx.font = `500 12px ${FONT_FAMILY}`;
  ctx.fillStyle = '#57534E';

  ctx.textAlign = 'right';
  ctx.fillText('ردیف', cols.idx.r, thY);
  ctx.fillText('یادداشت', cols.note.r, thY);

  ctx.textAlign = 'left';
  ctx.fillText('وزن ناخالص (گرم)', cols.weight.l, thY);
  ctx.fillText('عیار (از ۱۰۰۰)', cols.purity.l, thY);
  ctx.fillStyle = '#18181B';
  ctx.fillText('وزن معادل ۷۵۰ (گرم)', cols.eq750.l, thY);
  ctx.fillStyle = '#57534E';
  ctx.fillText('اختلاف با ۷۵۰', cols.diff.l, thY);

  // Table Rows
  pieces.forEach((piece, index) => {
    const rowTop = tblY + tableHeaderH + index * rowH;
    const rowMid = rowTop + rowH / 2;
    const eq = calcEquivalent750(piece.weight, piece.purity);
    const diff = eq - piece.weight;
    const isPos = diff > diffThreshold;
    const isNeg = diff < -diffThreshold;

    if (index % 2 === 1) {
      ctx.fillStyle = '#FCFCFA';
      ctx.fillRect(padX, rowTop, contentW, rowH);
    }

    if (index > 0) {
      ctx.strokeStyle = '#F0EEE8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padX, rowTop);
      ctx.lineTo(width - padX, rowTop);
      ctx.stroke();
    }

    // Row number
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#78716C';
    ctx.font = `400 12px ${FONT_FAMILY}`;
    ctx.fillText(String(index + 1), cols.idx.r, rowMid);

    // Weight
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#18181B';
    ctx.font = `500 14px ${FONT_FAMILY}`;
    ctx.fillText(formatWeight(piece.weight, precision), cols.weight.l, rowMid);

    // Purity
    ctx.fillStyle = '#44403C';
    ctx.font = `400 14px ${FONT_FAMILY}`;
    ctx.fillText(formatPurity(piece.purity), cols.purity.l, rowMid);

    // Equivalent 750
    ctx.fillStyle = '#18181B';
    ctx.font = `600 14px ${FONT_FAMILY}`;
    ctx.fillText(formatWeight(eq, precision), cols.eq750.l, rowMid);

    // Diff
    ctx.fillStyle = isPos ? '#166534' : isNeg ? '#991B1B' : '#78716C';
    ctx.font = `500 13px ${FONT_FAMILY}`;
    ctx.fillText(formatSignedWeight(diff, precision), cols.diff.l, rowMid);

    // Note
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = `400 12px ${FONT_FAMILY}`;
    const noteText = piece.note.trim();
    if (noteText) {
      ctx.fillStyle = '#44403C';
      ctx.fillText(truncateText(ctx, noteText, cols.note.r - cols.note.l), cols.note.r, rowMid);
    } else {
      ctx.fillStyle = '#C7C3B8';
      ctx.fillText('—', cols.note.r, rowMid);
    }
  });

  // Table Footer (Totals Row)
  const tfTop = tblY + tableHeaderH + pieces.length * rowH;
  const tfMid = tfTop + tableFooterH / 2;
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(padX, tfTop, contentW, tableFooterH);

  ctx.strokeStyle = '#DCD9D0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, tfTop);
  ctx.lineTo(width - padX, tfTop);
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#57534E';
  ctx.font = `600 12px ${FONT_FAMILY}`;
  ctx.fillText('جمع کل', cols.idx.r, tfMid);
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.fillText(`${summary.count} قطعه`, cols.note.r, tfMid);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#18181B';
  ctx.font = `600 14px ${FONT_FAMILY}`;
  ctx.fillText(formatWeight(summary.totalWeight, precision), cols.weight.l, tfMid);

  ctx.fillStyle = '#57534E';
  ctx.font = `500 13px ${FONT_FAMILY}`;
  ctx.fillText(formatAvgPurity(summary.avgPurity), cols.purity.l, tfMid);

  ctx.fillStyle = '#8F5E0E';
  ctx.font = `700 14px ${FONT_FAMILY}`;
  ctx.fillText(formatWeight(summary.totalWeight750, precision), cols.eq750.l, tfMid);

  ctx.fillStyle = totalDiffColor;
  ctx.font = `600 13px ${FONT_FAMILY}`;
  ctx.fillText(formatSignedWeight(summary.totalDiff, precision), cols.diff.l, tfMid);

  ctx.restore();

  // Outer border for table container
  drawRoundedRect(ctx, padX, tblY, contentW, tableH, 12);
  ctx.strokeStyle = '#E5E3DC';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Footer
  const footerY = tblY + tableH + gapAfterTable + footerH / 2;
  ctx.direction = 'rtl';
  ctx.fillStyle = '#78716C';
  ctx.font = `400 12px ${FONT_FAMILY}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    'فرمول محاسبه: وزن معادل ۷۵۰ = (وزن ناخالص × عیار) ÷ ۷۵۰',
    width - padX,
    footerY
  );
  ctx.textAlign = 'left';
  ctx.fillText(`دقت نمایش: ${precision === 3 ? '۰.۰۰۱' : '۰.۰۱'} گرم`, padX, footerY);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to export PNG image'));
        }
      },
      'image/png',
      1.0
    );
  });
}
