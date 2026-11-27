import { activitiesApi } from '../api.js';
import { showToast } from '../toast.js';
import { activitiesStore } from './store.js';
import { renderTable, initTableEvents } from './render.js';
import { initActivitiesModal } from './modal.js';
import {
  exportActivitiesCsv, exportActivitiesOds, exportActivitiesPdf,
} from '../export/index.js';

let monthsReady = false;

function currentMonth() {
  return document.getElementById('actMonth').value || '';
}

function currentQuery() {
  return document.getElementById('actSearch').value;
}

function monthLabel(month) {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })
    .format(new Date(year, number - 1, 1));
}

async function refreshMonths() {
  const entries = await activitiesApi.list();
  const months = [...new Set(entries.map(entry => entry.date.slice(0, 7)))].sort().reverse();
  const select = document.getElementById('actMonth');
  const previous = select.value;
  select.innerHTML = '<option value="">Semua bulan</option>' + months
    .map(month => `<option value="${month}">${monthLabel(month)}</option>`)
    .join('');

  if (!monthsReady) {
    select.value = months.includes('2026-11') ? '2026-11' : (months[0] ?? '');
    monthsReady = true;
  } else if (previous) {
    select.value = months.includes(previous) ? previous : '';
  }
}

function render() {
  const visible = activitiesStore.visible(currentQuery());
  renderTable(visible, activitiesStore.activities.length);
}

async function load() {
  try {
    await activitiesStore.load(currentMonth());
    render();
    return true;
  } catch (error) {
    showToast(`Gagal memuat kegiatan: ${error.message}`, true);
    return false;
  }
}

async function handleUpdate(id, field, value) {
  try {
    await activitiesStore.update(id, { [field]: value });
    if (field === 'date') render();
  } catch (error) {
    showToast(error.message, true);
    await load();
  }
}

async function handleDelete(id) {
  if (!confirm('Hapus kegiatan ini?')) return;
  try {
    await activitiesStore.remove(id);
    await refreshMonths();
    render();
    showToast('Kegiatan dihapus');
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleCreate(data) {
  await activitiesStore.create(data);
  await refreshMonths();
  render();
  showToast('Kegiatan berhasil ditambahkan');
}

function bindFilters() {
  document.getElementById('actSearch').addEventListener('input', render);
  document.getElementById('actMonth').addEventListener('change', load);
  document.getElementById('actExportCsvBtn').addEventListener('click', exportActivitiesCsv);
  document.getElementById('actExportOdsBtn').addEventListener('click', exportActivitiesOds);
  document.getElementById('actExportPdfBtn').addEventListener('click', () => exportActivitiesPdf(currentQuery(), currentMonth()));
}

export async function initActivities() {
  initTableEvents({
    onUpdate: handleUpdate,
    onEdit: handleUpdate,
    onDelete: handleDelete,
    onRender: render,
  });
  bindFilters();

  try {
    await refreshMonths();
  } catch (error) {
    showToast(`Gagal memuat daftar bulan: ${error.message}`, true);
    return false;
  }

  const ok = await load();
  if (!ok) return false;
  initActivitiesModal(handleCreate);
  return true;
}
