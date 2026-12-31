import { showToast } from '../toast.js';
import { debounce } from '../utils.js';
import { withLoading } from '../ui/loading.js';
import { dogsStore } from './store.js';
import {
  renderTable, renderStats, renderRoomChips, renderFilterOptions, initTableEvents,
} from './render.js';
import { initDogsModal, openDogModal, openDogHistory } from './modal.js';
import { exportDogsCsv, exportDogsOds, exportDogsPdf } from '../export/index.js';

const $ = id => document.getElementById(id);
let bound = false;

function currentQuery() {
  return $('dogSearch').value;
}

function currentRoom() {
  return $('dogRoomFilter').value;
}

function currentStatus() {
  return $('dogStatusFilter').value;
}

function visibleDogs() {
  return dogsStore.visible(currentQuery(), currentRoom(), currentStatus());
}

function render() {
  const query = currentQuery();
  const room = currentRoom();
  const status = currentStatus();
  renderTable(dogsStore.visible(query, room, status), dogsStore.dogs.length, query, room, status);
  renderStats();
  renderRoomChips(room);
}

async function load() {
  try {
    await withLoading(() => dogsStore.load());
    render();
    return true;
  } catch (error) {
    showToast(`Gagal memuat doggy: ${error.message}`, {
      error: true,
      action: { label: 'Coba lagi', onClick: load },
    });
    return false;
  }
}

async function handleUpdate(id, field, value, alwaysRender = false) {
  try {
    await dogsStore.update(id, { [field]: value });
    if (alwaysRender || !['name', 'notes'].includes(field)) render();
    if (field === 'status' || field === 'room') {
      showToast('Perubahan tercatat di riwayat doggy');
    }
  } catch (error) {
    showToast(error.message, true);
    await load();
  }
}

async function handleCreate(data) {
  const { id, ...payload } = data;
  if (id) {
    const editing = dogsStore.dogs.find(dog => dog.id === id);
    if (editing && editing.status === payload.status && editing.room === payload.room) {
      delete payload.change_note;
    }
    await dogsStore.update(id, payload);
    showToast('Data doggy diperbarui');
  } else {
    await dogsStore.create(payload);
    showToast('Doggy berhasil ditambahkan');
  }
  render();
}

async function handleHistoryChange(id, patch) {
  await dogsStore.update(id, patch);
  render();
}

async function handleDelete(id) {
  const removed = dogsStore.dogs.find(dog => dog.id === id);
  if (!removed) return;
  if (!confirm(`Hapus doggy "${removed.name}" beserta riwayatnya?`)) return;
  try {
    await dogsStore.remove(id);
    render();
    showToast('Doggy dihapus', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await dogsStore.create(removed);
          render();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

function resetFilters() {
  $('dogSearch').value = '';
  $('dogRoomFilter').value = '';
  $('dogStatusFilter').value = '';
  document.querySelector('[data-clear="dogSearch"]').hidden = true;
  render();
}

function bindSortHeaders() {
  const headers = document.querySelectorAll('#tab-dogs th[data-sort]');
  for (const header of headers) {
    header.addEventListener('click', () => {
      const field = header.dataset.sort;
      if (dogsStore.sortField === field) {
        dogsStore.sortDir = dogsStore.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        dogsStore.sortField = field;
        dogsStore.sortDir = 'asc';
      }
      for (const other of headers) {
        other.classList.remove('sorted-asc', 'sorted-desc');
        if (other.dataset.sort === field) {
          other.classList.add(dogsStore.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc');
        }
      }
      render();
    });
  }
}

function bindFilters() {
  const applySearch = debounce(() => render());
  $('dogSearch').addEventListener('input', applySearch);
  $('dogRoomFilter').addEventListener('change', render);
  $('dogStatusFilter').addEventListener('change', render);
  $('dogRoomChips').addEventListener('click', event => {
    const chip = event.target.closest('[data-room]');
    if (!chip) return;
    $('dogRoomFilter').value = $('dogRoomFilter').value === chip.dataset.room ? '' : chip.dataset.room;
    render();
  });
  $('dogEmpty').addEventListener('click', event => {
    if (event.target.id === 'dogEmptyReset') resetFilters();
    if (event.target.id === 'dogEmptyAdd') openDogModal();
  });
  $('dogExportCsvBtn').addEventListener('click', () => exportDogsCsv(visibleDogs()));
  $('dogExportOdsBtn').addEventListener('click', () => exportDogsOds(visibleDogs()));
  $('dogExportPdfBtn').addEventListener('click', () => exportDogsPdf(visibleDogs()));
  bindSortHeaders();
}

export async function initDogs() {
  if (!bound) {
    renderFilterOptions();
    initTableEvents({
      onUpdate: (id, field, value) => handleUpdate(id, field, value, false),
      onEdit: (id, field, value) => handleUpdate(id, field, value, true),
      onDelete: handleDelete,
      onHistory: openDogHistory,
    });
    initDogsModal({ onSubmit: handleCreate, onHistoryChange: handleHistoryChange });
    bindFilters();
    bound = true;
  }
  return load();
}
