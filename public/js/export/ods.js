import { createZip } from './zip.js';

const OFFICE_NS = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0';
const TABLE_NS = 'urn:oasis:names:tc:opendocument:xmlns:table:1.0';
const TEXT_NS = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0';
const META_NS = 'urn:oasis:names:tc:opendocument:xmlns:meta:1.0';
const STYLE_NS = 'urn:oasis:names:tc:opendocument:xmlns:style:1.0';
const FO_NS = 'urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0';
const MANIFEST_NS = 'urn:oasis:names:tc:opendocument:xmlns:manifest:1.0';

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  })[character]);
}

export const textCell = value => ({ type: 'string', value: String(value ?? '') });
export const numberCell = value => ({ type: 'float', value: Number(value) || 0 });

function cellXml(cell) {
  const value = cell.type === 'float' ? cell.value : String(cell.value ?? '');
  const type = cell.type === 'float' ? 'office:value-type="float" office:value="' + value + '"' : 'office:value-type="string"';
  return `<table:table-cell ${type}><text:p>${escapeXml(value)}</text:p></table:table-cell>`;
}

function rowXml(cells) {
  return `<table:table-row>${cells.map(cellXml).join('')}</table:table-row>`;
}

function tableXml(sheet) {
  return `<table:table table:name="${escapeXml(sheet.name)}">${sheet.rows.map(rowXml).join('')}</table:table>`;
}

function contentXml(sheets) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="${OFFICE_NS}" xmlns:table="${TABLE_NS}" xmlns:text="${TEXT_NS}" office:version="1.2">
<office:body><office:spreadsheet>${sheets.map(tableXml).join('')}</office:spreadsheet></office:body>
</office:document-content>`;
}

function metaXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta xmlns:office="${OFFICE_NS}" xmlns:meta="${META_NS}" office:version="1.2">
<office:meta><meta:generator>Meeting Schedule</meta:generator></office:meta>
</office:document-meta>`;
}

function stylesXml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="${OFFICE_NS}" xmlns:style="${STYLE_NS}" xmlns:fo="${FO_NS}" office:version="1.2">
<office:styles><style:default-style style:family="table-cell"><style:table-cell-properties fo:padding="0.05in" fo:border="0.5pt solid #cccccc"/></style:default-style></office:styles>
</office:document-styles>`;
}

function manifestXml() {
  const entry = (path, type) => `<manifest:file-entry manifest:full-path="${path}" manifest:media-type="${type}"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="${MANIFEST_NS}" manifest:version="1.2">
${entry('/', 'application/vnd.oasis.opendocument.spreadsheet')}
${entry('content.xml', 'text/xml')}
${entry('styles.xml', 'text/xml')}
${entry('meta.xml', 'text/xml')}
${entry('mimetype', 'text/plain')}
</manifest:manifest>`;
}

export function buildOds(sheets) {
  return createZip([
    { name: 'mimetype', data: 'application/vnd.oasis.opendocument.spreadsheet' },
    { name: 'META-INF/manifest.xml', data: manifestXml() },
    { name: 'content.xml', data: contentXml(sheets) },
    { name: 'styles.xml', data: stylesXml() },
    { name: 'meta.xml', data: metaXml() },
  ]);
}
