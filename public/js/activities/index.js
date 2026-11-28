import { showToast } from '../toast.js';
import { activitiesStore } from './store.js';
import { renderTable, initTableEvents } from './render.js';
import { initActivitiesModal } from './modal.js';
import {
  exportActivitiesCsv, exportActivitiesOds, exportActivitiesPdf,
} from '../export/index.js';

let activeMonth = '';

function todayMonth() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 7);
}

function currentMonth() {
  return activeMonth;
}

function currentQuery() {
  return document.getElementById('actSearch').value;
}

function monthLabel(month) {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' })
    .format(new Date(year, number - 1, 1)).toUpperCase();
}

function updateMonthLabel() {
  document.getElementById('actMonthLabel').textContent = activeMonth ? monthLabel(activeMonth) : 'SEMUA BULAN';
}

async function setMonth(month) {
  activeMonth = month;
  updateMonthLabel();
  await load();
}

function shiftMonth(delta) {
  const [year, number] = (activeMonth || todayMonth()).split('-').map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  const next = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  setMonth(next);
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
    render();
    showToast('Kegiatan dihapus');
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleCreate(data) {
  await activitiesStore.create(data);
  render();
  showToast('Kegiatan berhasil ditambahkan');
}

function bindFilters() {
  document.getElementById('actSearch').addEventListener('input', render);
  document.getElementById('actPrev').addEventListener('click', () => shiftMonth(-1));
  document.getElementById('actNext').addEventListener('click', () => shiftMonth(1));
  document.getElementById('actAllMonths').addEventListener('click', () => setMonth(''));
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

  activeMonth = todayMonth();
  updateMonthLabel();

  const ok = await load();
  if (!ok) return false;
  initActivitiesModal(handleCreate);
  return true;
}
