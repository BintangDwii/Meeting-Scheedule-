import { showToast } from './toast.js';
import { store } from './store.js';
import { renderTable, initTable, renderArchiveTable, initArchiveTable } from './ui/table.js';
import { renderStats } from './ui/stats.js';
import { initModal, openMeetingModal } from './ui/modal.js';
import { initCalendar } from './calendar/index.js';
import { toCsv, debounce } from './utils.js';
import { initTabs, initSidebar } from './tabs.js';
import { initInventory } from './inventory/index.js';
import { initActivities } from './activities/index.js';
import { withLoading } from './ui/loading.js';
import { initTheme } from './theme.js';
import { exportMeetingsOds, exportMeetingsPdf } from './export/index.js';
import { initTodos, setCalendarRefresh } from './todos/index.js';
import { todosStore } from './todos/store.js';
import { openTodoModal } from './todos/modal.js';
import { initDogs } from './dogs/index.js';

const $ = id => document.getElementById(id);
const SEARCH_BY_TAB = { meetings: 'searchInput', archive: 'archiveSearch', todo: 'todoSearch', inventory: 'invSearch', activities: 'actSearch', dogs: 'dogSearch' };
let refreshCalendar = () => {};
let activeTab = 'meetings';

function resetFilters() {
  store.query = '';
  store.status = '';
  $('searchInput').value = '';
  $('statusFilter').value = '';
  const clear = document.querySelector('[data-clear="searchInput"]');
  if (clear) clear.hidden = true;
  renderAll();
}

function renderAll() {
  const visible = store.visible();
  renderTable(visible, store.meetings.length);
  renderStats(store.meetings);

  const empty = $('emptyState');
  if (!empty.hidden) {
    if (store.meetings.length && (store.query || store.status)) {
      empty.innerHTML = 'Tidak ada hasil untuk filter ini. <button type="button" class="link-btn" id="emptyResetBtn">Reset filter</button>';
      $('emptyResetBtn').addEventListener('click', resetFilters);
    } else {
      empty.innerHTML = 'Belum ada meeting. <button type="button" class="link-btn" id="emptyAddBtn">Tambah meeting</button>';
      $('emptyAddBtn').addEventListener('click', () => openMeetingModal());
    }
  }

  const archiveVisible = store.visibleArchived();
  renderArchiveTable(archiveVisible, store.archived.length);
  const archiveEmpty = $('archiveEmpty');
  if (!archiveEmpty.hidden) {
    archiveEmpty.textContent = store.archiveQuery
      ? 'Tidak ada hasil untuk pencarian ini.'
      : 'Belum ada meeting yang diarsipkan. Ubah status meeting menjadi Completed untuk dapat mengarsipkannya.';
  }
}

async function handleUpdate(id, field, value) {
  try {
    await store.update(id, { [field]: value });
    if (field === 'status' || field === 'agenda' || field === 'notes') renderAll();
    refreshCalendar();
  } catch (error) {
    showToast(error.message, true);
    renderAll();
  }
}

async function handleDelete(id) {
  const removed = store.meetings.find(meeting => meeting.id === id);
  if (!removed) return;
  if (!confirm('Hapus jadwal meeting ini?')) return;
  try {
    await store.remove(id);
    renderAll();
    refreshCalendar();
    showToast('Meeting dihapus', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await store.create(removed);
          renderAll();
          refreshCalendar();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleArchive(id) {
  const meeting = store.meetings.find(item => item.id === id);
  if (!meeting) return;
  if (!confirm(`Arsipkan meeting "${meeting.agenda}"?`)) return;
  try {
    await store.archive(id);
    renderAll();
    refreshCalendar();
    showToast('Meeting diarsipkan', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await store.unarchive(id);
          renderAll();
          refreshCalendar();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
    renderAll();
  }
}

async function handleUnarchive(id) {
  const meeting = store.archived.find(item => item.id === id);
  if (!meeting) return;
  try {
    await store.unarchive(id);
    renderAll();
    refreshCalendar();
    showToast('Meeting dikembalikan ke daftar', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await store.archive(id);
          renderAll();
          refreshCalendar();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
    renderAll();
  }
}

async function handleTodoDelete(id) {
  const removed = todosStore.todos.find(item => item.id === id);
  if (!removed) return;
  if (!confirm('Hapus todo ini?')) return;
  try {
    await todosStore.remove(id);
    refreshCalendar();
    showToast('Todo dihapus', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await todosStore.create(removed);
          refreshCalendar();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleTodoToggle(id, done) {
  try {
    await todosStore.update(id, { done });
    refreshCalendar();
  } catch (error) {
    showToast(error.message, true);
    refreshCalendar();
  }
}

async function handleCreate(data) {
  if (data.id) {
    await store.update(data.id, data);
    showToast('Meeting diperbarui');
  } else {
    await store.create(data);
    showToast('Meeting berhasil ditambahkan');
  }
  renderAll();
  refreshCalendar();
}

function handleExport() {
  const blob = new Blob([toCsv(store.visible())], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'my-workspace-meetings.csv';
  anchor.click();
  URL.revokeObjectURL(url);
  showToast('File CSV berhasil diekspor');
}

function bindSortHeaders() {
  const headers = document.querySelectorAll('#tab-meetings th[data-sort]');
  for (const header of headers) {
    header.addEventListener('click', () => {
      const field = header.dataset.sort;
      if (store.sortField === field) {
        store.sortDir = store.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        store.sortField = field;
        store.sortDir = 'asc';
      }
      for (const other of headers) {
        other.classList.remove('sorted-asc', 'sorted-desc');
        if (other.dataset.sort === field) {
          other.classList.add(store.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc');
        }
      }
      renderAll();
    });
  }
}

function bindShell() {
  const applySearch = debounce(() => {
    store.query = $('searchInput').value;
    renderAll();
  });
  $('searchInput').addEventListener('input', applySearch);
  const applyArchiveSearch = debounce(() => {
    store.archiveQuery = $('archiveSearch').value;
    renderAll();
  });
  $('archiveSearch').addEventListener('input', applyArchiveSearch);
  $('statusFilter').addEventListener('change', event => {
    store.status = event.target.value;
    renderAll();
  });
  $('exportBtn').addEventListener('click', handleExport);
  $('meetingExportOdsBtn').addEventListener('click', () => exportMeetingsOds());
  $('meetingExportPdfBtn').addEventListener('click', () => exportMeetingsPdf());
  bindSortHeaders();

  for (const button of document.querySelectorAll('[data-clear]')) {
    const input = $(button.dataset.clear);
    if (!input) continue;
    const sync = () => { button.hidden = !input.value; };
    input.addEventListener('input', sync);
    sync();
    button.addEventListener('click', () => {
      input.value = '';
      sync();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
  }

  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const target = SEARCH_BY_TAB[activeTab];
    if (!target) return;
    event.preventDefault();
    $(target).focus();
  });
}

async function bootstrap() {
  initTheme();
  bindShell();
  initSidebar();
  initTable({
    onUpdate: handleUpdate,
    onEdit: handleUpdate,
    onDelete: handleDelete,
    onArchive: handleArchive,
    onRender: renderAll,
    onStats: () => renderStats(store.meetings),
  });
  initArchiveTable({ onUnarchive: handleUnarchive });
  initModal(handleCreate);
  setCalendarRefresh(() => refreshCalendar());

  let inventoryReady = false;
  let activitiesReady = false;
  let dogsReady = false;
  let calendarReady = false;
  initTabs(async name => {
    activeTab = name;
    if (name === 'calendar' && !calendarReady) {
      const calendar = await initCalendar({
        onAdd: date => openMeetingModal({ date }),
        onEdit: meeting => openMeetingModal(meeting),
        onDelete: handleDelete,
        onStatus: (id, status) => handleUpdate(id, 'status', status),
        onTodoEdit: todo => openTodoModal(todo),
        onTodoDelete: handleTodoDelete,
        onTodoToggle: handleTodoToggle,
      });
      refreshCalendar = calendar.refresh;
      calendarReady = true;
    }
    if (name === 'calendar') refreshCalendar();
    if (name === 'todo') initTodos();
    if (name === 'inventory' && !inventoryReady) {
      inventoryReady = await initInventory();
    }
    if (name === 'activities' && !activitiesReady) {
      activitiesReady = await initActivities();
    }
    if (name === 'dogs' && !dogsReady) {
      dogsReady = await initDogs();
    }
  });

  try {
    await withLoading(async () => {
      await store.load();
      await todosStore.load();
    });
    renderAll();
    initTodos();
    refreshCalendar();
  } catch (error) {
    showToast(`Gagal memuat data: ${error.message}`, true);
  }
}

bootstrap();
