import { showToast } from '../toast.js';
import { debounce } from '../utils.js';
import { withLoading } from '../ui/loading.js';
import { activitiesStore } from './store.js';
import { renderTable, initTableEvents, renderSummaryStats } from './render.js';
import { initActivitiesModal } from './modal.js';
import {
  exportActivitiesCsv, exportActivitiesOds, exportActivitiesPdf,
} from '../export/index.js';

let activeMonth = '';
let bound = false;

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
  renderSummaryStats(activitiesStore.activities, activeMonth ? 'Bulan ini' : 'Semua bulan');

  const empty = document.getElementById('actEmpty');
  if (!empty.hidden) {
    const label = activeMonth ? 'Bulan ini' : 'Semua bulan';
    empty.innerHTML = `Belum ada kegiatan ${label}. <button type="button" class="link-btn" id="actEmptyAdd">Tambah kegiatan</button>`;
    document.getElementById('actEmptyAdd').addEventListener('click', () => {
      document.getElementById('actAddBtn').click();
    });
  }
}

async function load() {
  try {
    await withLoading(() => activitiesStore.load(currentMonth()));
    render();
    return true;
  } catch (error) {
    showToast(`Gagal memuat kegiatan: ${error.message}`, {
      error: true,
      action: { label: 'Coba lagi', onClick: () => load() },
    });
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
  const removed = activitiesStore.activities.find(activity => activity.id === id);
  if (!removed) return;
  if (!confirm('Hapus kegiatan ini?')) return;
  try {
    await activitiesStore.remove(id);
    render();
    showToast('Kegiatan dihapus', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await activitiesStore.create(removed);
          render();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleCreate(data) {
  await activitiesStore.create(data);
  render();
  showToast('Kegiatan berhasil ditambahkan');
}


function bindSortHeaders() {
  const headers = document.querySelectorAll('#tab-activities th[data-sort]');
  for (const header of headers) {
    header.addEventListener('click', () => {
      const field = header.dataset.sort;
      if (activitiesStore.sortField === field) {
        activitiesStore.sortDir = activitiesStore.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        activitiesStore.sortField = field;
        activitiesStore.sortDir = 'asc';
      }
      for (const other of headers) {
        other.classList.remove('sorted-asc', 'sorted-desc');
        if (other.dataset.sort === field) {
          other.classList.add(activitiesStore.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc');
        }
      }
      render();
    });
  }
}

function bindFilters() {
  const applySearch = debounce(() => render());
  document.getElementById('actSearch').addEventListener('input', applySearch);
  document.getElementById('actPrev').addEventListener('click', () => shiftMonth(-1));
  document.getElementById('actNext').addEventListener('click', () => shiftMonth(1));
  document.getElementById('actAllMonths').addEventListener('click', () => setMonth(''));
  document.getElementById('actExportCsvBtn').addEventListener('click', () => exportActivitiesCsv(currentQuery()));
  document.getElementById('actExportOdsBtn').addEventListener('click', () => exportActivitiesOds(currentQuery()));
  document.getElementById('actExportPdfBtn').addEventListener('click', () => exportActivitiesPdf(currentQuery(), currentMonth()));
  bindSortHeaders();
}

export async function initActivities() {
  if (!bound) {
    initTableEvents({
      onUpdate: handleUpdate,
      onEdit: handleUpdate,
      onDelete: handleDelete,
      onRender: render,
    });
    bindFilters();
    initActivitiesModal(handleCreate);
    bound = true;
    activeMonth = todayMonth();
    updateMonthLabel();
  }

  const ok = await load();
  return ok;
}
