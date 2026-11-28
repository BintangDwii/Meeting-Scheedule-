import { showToast } from './toast.js';
import { store } from './store.js';
import { renderTable, initTable } from './ui/table.js';
import { renderStats } from './ui/stats.js';
import { initModal, openMeetingModal } from './ui/modal.js';
import { initCalendar } from './calendar/index.js';
import { toCsv } from './utils.js';
import { initTabs, initSidebar } from './tabs.js';
import { initInventory } from './inventory/index.js';
import { initActivities } from './activities/index.js';
import { exportMeetingsOds, exportMeetingsPdf } from './export/index.js';

const $ = id => document.getElementById(id);
let refreshCalendar = () => {};

function renderAll() {
  const visible = store.visible();
  renderTable(visible, store.meetings.length);
  renderStats(store.meetings);
}

async function handleUpdate(id, field, value) {
  try {
    await store.update(id, { [field]: value });
    if (field === 'status') renderStats(store.meetings);
    if (field === 'agenda' || field === 'notes') renderAll();
    refreshCalendar();
  } catch (error) {
    showToast(error.message, true);
    renderAll();
  }
}

async function handleDelete(id) {
  if (!confirm('Hapus jadwal meeting ini?')) return;
  try {
    await store.remove(id);
    renderAll();
    refreshCalendar();
    showToast('Meeting dihapus');
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleCreate(data) {
  await store.create(data);
  renderAll();
  refreshCalendar();
  showToast('Meeting berhasil ditambahkan');
}

function handleExport() {
  const blob = new Blob([toCsv(store.meetings)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'meeting-schedule.csv';
  anchor.click();
  URL.revokeObjectURL(url);
  showToast('File CSV berhasil diekspor');
}

function bindShell() {
  $('searchInput').addEventListener('input', event => {
    store.query = event.target.value;
    renderAll();
  });
  $('statusFilter').addEventListener('change', event => {
    store.status = event.target.value;
    renderAll();
  });
  $('exportBtn').addEventListener('click', handleExport);
  $('meetingExportOdsBtn').addEventListener('click', exportMeetingsOds);
  $('meetingExportPdfBtn').addEventListener('click', exportMeetingsPdf);
}

async function bootstrap() {
  bindShell();
  initSidebar();
  initTable({
    onUpdate: handleUpdate,
    onEdit: handleUpdate,
    onDelete: handleDelete,
    onRender: renderAll,
    onStats: () => renderStats(store.meetings),
  });
  initModal(handleCreate);

  let inventoryReady = false;
  let activitiesReady = false;
  let calendarReady = false;
  initTabs(async name => {
    if (name === 'calendar' && !calendarReady) {
      const calendar = await initCalendar({ onAdd: date => openMeetingModal({ date }) });
      refreshCalendar = calendar.refresh;
      calendarReady = true;
    }
    if (name === 'calendar') refreshCalendar();
    if (name === 'inventory' && !inventoryReady) {
      inventoryReady = await initInventory();
    }
    if (name === 'activities' && !activitiesReady) {
      activitiesReady = await initActivities();
    }
  });

  try {
    await store.load();
    renderAll();
  } catch (error) {
    showToast(`Gagal memuat data: ${error.message}`, true);
  }
}

bootstrap();
