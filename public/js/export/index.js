import { store } from '../store.js';
import { inventoryStore } from '../inventory/store.js';
import { activitiesStore } from '../activities/store.js';
import { dogsStore } from '../dogs/store.js';
import { dayName } from '../utils.js';
import { showToast } from '../toast.js';
import { buildOds, textCell, numberCell } from './ods.js';
import { buildPdf } from './pdf.js';

const meetingHeaders = ['No.', 'Tanggal', 'Hari', 'Jam', 'Agenda Meeting', 'Peserta', 'Lokasi / Link', 'Status', 'Catatan'];
const inventoryHeaders = ['Tanggal', 'Stock (kg)', 'Pagi (kg)', 'Sore (kg)', 'Sisa (kg)', 'Restock (kg)', 'Catatan', 'Alert'];
const inventoryPdfColumns = [
  { label: inventoryHeaders[0], width: 70 }, { label: inventoryHeaders[1], width: 60 },
  { label: inventoryHeaders[2], width: 55 }, { label: inventoryHeaders[3], width: 55 },
  { label: inventoryHeaders[4], width: 55 }, { label: inventoryHeaders[5], width: 65 },
  { label: inventoryHeaders[6], width: 150 },
];

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function downloadCsv(lines, filename) {
  const csv = '\uFEFF' + lines
    .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  download(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
}

function meetingRows(rows = store.visible()) {
  return rows.map((meeting, index) => [
    String(index + 1).padStart(2, '0'), meeting.date, dayName(meeting.date), meeting.time,
    meeting.agenda, meeting.people, meeting.place, meeting.status, meeting.notes,
  ]);
}

function inventoryRowData(entry) {
  return [
    entry.date, entry.stock_kg, entry.usage_am_kg, entry.usage_pm_kg,
    entry.sisa_kg, entry.restock_kg, entry.note, entry.alert ? 'info supplier' : '',
  ];
}

function inventoryOdsCells(row) {
  return [
    textCell(row[0]), numberCell(row[1]), numberCell(row[2]), numberCell(row[3]),
    numberCell(row[4]), numberCell(row[5]), textCell(row[6]), textCell(row[7]),
  ];
}

function selectedByItem(entries) {
  return inventoryStore.items
    .map(item => ({ item, rows: entries.filter(entry => entry.item_id === item.id) }))
    .filter(group => group.rows.length > 0);
}

function inventoryRows(item, query = '', itemId = '') {
  return inventoryStore.visible(query, itemId)
    .filter(entry => entry.item_id === item.id)
    .map(inventoryRowData);
}

export function exportMeetingsOds(data = store.visible()) {
  const rows = [meetingHeaders.map(textCell), ...meetingRows(data).map(row => row.map(textCell))];
  download(buildOds([{ name: 'Meeting', rows }]), 'my-workspace-meetings.ods');
  showToast('File ODS berhasil diekspor');
}

export function exportMeetingsPdf(data = store.visible()) {
  const columns = [
    { label: meetingHeaders[0], width: 22 }, { label: meetingHeaders[1], width: 62 },
    { label: meetingHeaders[2], width: 55 }, { label: meetingHeaders[3], width: 35 },
    { label: meetingHeaders[4], width: 200 }, { label: meetingHeaders[5], width: 95 },
    { label: meetingHeaders[6], width: 90 }, { label: meetingHeaders[7], width: 55 },
    { label: meetingHeaders[8], width: 135 },
  ];
  const pdf = buildPdf({
    title: 'My Workspace',
    tables: [{ title: 'Daftar Meeting', columns, rows: meetingRows(data) }],
  });
  download(pdf, 'my-workspace-meetings.pdf');
  showToast('File PDF berhasil diekspor');
}

export function exportInventoryOds(query = '', itemId = '') {
  const sheets = inventoryStore.items.map(item => ({
    name: item.name,
    rows: [
      inventoryHeaders.map(textCell),
      ...inventoryRows(item, query, itemId).map(inventoryOdsCells),
    ],
  }));
  download(buildOds(sheets), 'inventori.ods');
  showToast('File ODS berhasil diekspor');
}

export function exportInventoryPdf(query = '', itemId = '') {
  const tables = inventoryStore.items.map(item => ({
    title: `Stock ${item.name}`,
    columns: inventoryPdfColumns,
    rows: inventoryRows(item, query, itemId).map(row => row.slice(0, 7)),
  }));
  download(buildPdf({ title: 'Stock Dewata Shelter', tables }), 'inventori.pdf');
  showToast('File PDF berhasil diekspor');
}

export function exportInventorySelectedCsv(entries = []) {
  const headers = ['Tanggal', 'Item', 'Stock (kg)', 'Pagi (kg)', 'Sore (kg)', 'Sisa (kg)', 'Restock (kg)', 'Catatan', 'Alert'];
  const lines = [
    headers,
    ...entries.map(entry => [
      entry.date, entry.item_name, entry.stock_kg, entry.usage_am_kg, entry.usage_pm_kg,
      entry.sisa_kg, entry.restock_kg, entry.note, entry.alert ? 'info supplier' : '',
    ]),
  ];
  downloadCsv(lines, 'inventori-terpilih.csv');
  showToast('File CSV berhasil diekspor');
}

export function exportInventorySelectedOds(entries = []) {
  const sheets = selectedByItem(entries).map(({ item, rows }) => ({
    name: item.name,
    rows: [
      inventoryHeaders.map(textCell),
      ...rows.map(entry => inventoryOdsCells(inventoryRowData(entry))),
    ],
  }));
  download(buildOds(sheets), 'inventori-terpilih.ods');
  showToast('File ODS berhasil diekspor');
}

export function exportInventorySelectedPdf(entries = []) {
  const tables = selectedByItem(entries).map(({ item, rows }) => ({
    title: `Stock ${item.name}`,
    columns: inventoryPdfColumns,
    rows: rows.map(inventoryRowData).map(row => row.slice(0, 7)),
  }));
  download(buildPdf({ title: 'Stock Dewata Shelter', tables }), 'inventori-terpilih.pdf');
  showToast('File PDF berhasil diekspor');
}

function activityRows(query) {
  return activitiesStore.visible(query).map(activity => [
    activity.date, activity.title, activity.description,
  ]);
}

export function exportActivitiesCsv(query = '') {
  const headers = ['Tanggal', 'Kegiatan', 'Keterangan'];
  const lines = [headers, ...activityRows(query)];
  downloadCsv(lines, 'rangkuman-kegiatan.csv');
  showToast('File CSV berhasil diekspor');
}

export function exportActivitiesOds(query = '') {
  const headers = ['Tanggal', 'Kegiatan', 'Keterangan'];
  const rows = [headers.map(textCell), ...activityRows(query).map(row => row.map(textCell))];
  download(buildOds([{ name: 'Kegiatan', rows }]), 'rangkuman-kegiatan.ods');
  showToast('File ODS berhasil diekspor');
}

export function exportActivitiesPdf(query = '', period = '') {
  const columns = [
    { label: 'Tanggal', width: 90 }, { label: 'Kegiatan', width: 200 },
    { label: 'Keterangan', width: 450 },
  ];
  const pdf = buildPdf({
    title: 'Rangkuman Kegiatan Dewata Shelter',
    tables: [{ title: period || 'Semua bulan', columns, rows: activityRows(query) }],
  });
  download(pdf, 'rangkuman-kegiatan.pdf');
  showToast('File PDF berhasil diekspor');
}

const dogHeaders = ['No.', 'Nama Doggy', 'Kamar', 'Status', 'Tanggal Status', 'Catatan'];

function dogRows(data = dogsStore.dogs) {
  return data.map((dog, index) => [
    String(index + 1).padStart(2, '0'), dog.name, dog.room, dog.status, dog.status_date, dog.notes,
  ]);
}

export function exportDogsCsv(data = dogsStore.dogs) {
  downloadCsv([dogHeaders, ...dogRows(data)], 'manajemen-doggy.csv');
  showToast('File CSV berhasil diekspor');
}

export function exportDogsOds(data = dogsStore.dogs) {
  const rows = [dogHeaders.map(textCell), ...dogRows(data).map(row => row.map(textCell))];
  download(buildOds([{ name: 'Doggy', rows }]), 'manajemen-doggy.ods');
  showToast('File ODS berhasil diekspor');
}

export function exportDogsPdf(data = dogsStore.dogs) {
  const columns = [
    { label: 'No.', width: 24 }, { label: 'Nama Doggy', width: 130 },
    { label: 'Kamar', width: 80 }, { label: 'Status', width: 120 },
    { label: 'Tanggal Status', width: 95 }, { label: 'Catatan', width: 340 },
  ];
  const pdf = buildPdf({
    title: 'Manajemen Doggy Dewata Shelter',
    tables: [{ title: 'Daftar Doggy', columns, rows: dogRows(data) }],
  });
  download(pdf, 'manajemen-doggy.pdf');
  showToast('File PDF berhasil diekspor');
}
