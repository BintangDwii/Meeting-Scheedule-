const PAGE_WIDTH = 841.89;
const PAGE_HEIGHT = 595.28;
const MARGIN = 36;

const REPLACEMENTS = {
  '–': '-', '—': '-', '·': '-', '≥': '>=', '≤': '<=',
  '▦': '#', '⚑': '*', '→': '->', '×': 'x', '⌕': '',
};

function sanitize(value) {
  return String(value ?? '').split('').map(character => {
    if (REPLACEMENTS[character] !== undefined) return REPLACEMENTS[character];
    const code = character.charCodeAt(0);
    return code < 32 || code > 126 ? '?' : character;
  }).join('');
}

function escapePdf(value) {
  return sanitize(value).replace(/([\\()])/g, '\\$1');
}

function wrap(value, maxWidth, size) {
  const text = sanitize(value);
  const limit = Math.max(1, Math.floor(maxWidth / (size * 0.52)));
  if (text.length <= limit) return [text];
  const lines = [];
  let rest = text;
  while (rest.length > limit && lines.length < 2) {
    lines.push(rest.slice(0, limit));
    rest = rest.slice(limit);
  }
  if (rest.length) lines.push(rest.length > limit ? rest.slice(0, limit - 2) + '..' : rest);
  return lines;
}

function round(value) {
  return Number(value.toFixed(2));
}

export function buildPdf({ title, tables }) {
  const pageStreams = [];
  let ops = [];
  let cursorY = MARGIN;

  function pdfY(top) {
    return round(PAGE_HEIGHT - top);
  }

  function drawText(x, top, value, size, bold = false) {
    ops.push(`BT /F${bold ? 2 : 1} ${size} Tf 1 0 0 1 ${round(x)} ${round(PAGE_HEIGHT - top - size)} Tm (${escapePdf(value)}) Tj ET`);
  }

  function fill(x, top, width, height, gray) {
    ops.push(`${gray} g ${round(x)} ${pdfY(top + height)} ${round(width)} ${round(height)} re f 0 g`);
  }

  function stroke(x1, top1, x2, top2, gray = '0.85') {
    ops.push(`${gray} g ${round(x1)} ${pdfY(top1)} m ${round(x2)} ${pdfY(top2)} l S 0 g`);
  }

  function newPage() {
    pageStreams.push(ops.join('\n'));
    ops = [];
    cursorY = MARGIN;
  }

  function ensureSpace(height) {
    if (cursorY + height > PAGE_HEIGHT - MARGIN) newPage();
  }

  function drawHeader(table, widths) {
    fill(MARGIN, cursorY, widths.reduce((sum, width) => sum + width, 0), 17, '0.92');
    let x = MARGIN;
    table.columns.forEach((column, index) => {
      drawText(x + 4, cursorY + 4, wrap(column.label, widths[index] - 6, 8)[0], 8, true);
      x += widths[index];
    });
    cursorY += 17;
  }

  function drawTable(table) {
    const widths = table.columns.map(column => column.width);
    ensureSpace(46);
    drawText(MARGIN, cursorY, table.title ?? '', 12, true);
    cursorY += 19;
    drawHeader(table, widths);

    table.rows.forEach((row, rowIndex) => {
      const cells = row.map((value, index) => wrap(value, widths[index] - 8, 8.5));
      const rowHeight = Math.max(14, Math.max(...cells.map(lines => lines.length)) * 10 + 5);
      if (cursorY + rowHeight > PAGE_HEIGHT - MARGIN) {
        newPage();
        drawHeader(table, widths);
      }
      if (rowIndex % 2 === 1) fill(MARGIN, cursorY, widths.reduce((sum, width) => sum + width, 0), rowHeight, '0.97');
      let x = MARGIN;
      cells.forEach((lines, index) => {
        lines.forEach((line, lineIndex) => {
          drawText(x + 4, cursorY + 3 + lineIndex * 10, line, 8.5);
        });
        x += widths[index];
      });
      cursorY += rowHeight;
      stroke(MARGIN, cursorY, MARGIN + widths.reduce((sum, width) => sum + width, 0), cursorY);
    });
    cursorY += 14;
  }

  drawText(MARGIN, cursorY - 6, title, 16, true);
  cursorY += 20;
  for (const table of tables) drawTable(table);
  pageStreams.push(ops.join('\n'));

  const objects = [];
  objects[0] = null;
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';

  const pageIds = [];
  for (const stream of pageStreams) {
    const pageId = objects.length;
    const contentId = pageId + 1;
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    pageIds.push(pageId);
  }
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 1; index < objects.length; index += 1) {
    offsets.push(pdf.length);
    pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let index = 1; index < objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new Blob([new TextEncoder().encode(pdf)], { type: 'application/pdf' });
}
