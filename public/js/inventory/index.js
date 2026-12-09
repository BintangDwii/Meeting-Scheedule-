import { showToast } from '../toast.js';
import { debounce, escapeHtml } from '../utils.js';
import { withLoading } from '../ui/loading.js';
import { inventoryStore } from './store.js';
import { renderTables, renderSummary, renderTrend, initInventoryTableEvents, initInventoryTrendEvents } from './render.js';
import { initInventoryModal } from './modal.js';
import { exportInventoryOds, exportInventoryPdf } from '../export/index.js';

let activeMonth = '';
let activeDate = '';
let modalReady = false;
let bound = false;
let trendChart = null;

function todayMonth() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 7);
}

function currentMonth() {
  return activeMonth;
}

function monthLabel(month) {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' })
    .format(new Date(year, number - 1, 1)).toUpperCase();
}

function updateMonthLabel() {
  document.getElementById('invMonthLabel').textContent = activeMonth ? monthLabel(activeMonth) : 'SEMUA BULAN';
}

function clearDateFilter() {
  if (!activeDate) return;
  activeDate = '';
  trendChart?.clear();
}

async function setMonth(month) {
  activeMonth = month;
  clearDateFilter();
  updateMonthLabel();
  await load();
}

function shiftMonth(delta) {
  const [year, number] = (activeMonth || todayMonth()).split('-').map(Number);
  const date = new Date(year, number - 1 + delta, 1);
  const next = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  setMonth(next);
}

function currentQuery() {
  return document.getElementById('invSearch').value;
}

function currentItem() {
  return document.getElementById('invItemFilter').value;
}

function setupItems() {
  const filter = document.getElementById('invItemFilter');
  filter.innerHTML = '<option value="">Semua item</option>' + inventoryStore.items
    .map(item => `<option value="${item.id}">${escapeHtml(item.name)}</option>`)
    .join('');
  if (!modalReady) {
    initInventoryModal(inventoryStore.items, handleCreate);
    modalReady = true;
  }
}

function clearDateFilterAndRender() {
  if (!activeDate) return;
  clearDateFilter();
  render();
}

function handleSelectDate(date) {
  activeDate = activeDate === date ? '' : date;
  render();
  return activeDate;
}

function render() {
  let visible = inventoryStore.visible(currentQuery(), currentItem());
  if (activeDate) visible = visible.filter(entry => entry.date === activeDate);
  renderTables(visible, inventoryStore.items, inventoryStore.entries.length);
  renderSummary(inventoryStore.entries, inventoryStore.items);
  renderTrend(inventoryStore.entries, activeDate);

  const chip = document.getElementById('invDateChip');
  chip.hidden = !activeDate;
  chip.innerHTML = activeDate
    ? `Tanggal ${escapeHtml(activeDate)} <span aria-hidden="true">&times;</span>`
    : '';

  const empty = document.getElementById('invEmpty');
  if (!empty.hidden) {
    if (activeDate) {
      empty.innerHTML = `Tidak ada catatan untuk ${escapeHtml(activeDate)}. <button type="button" class="link-btn" id="invClearDate">Hapus filter tanggal</button>`;
      document.getElementById('invClearDate').addEventListener('click', clearDateFilterAndRender);
    } else {
      const label = activeMonth ? 'Bulan ini' : 'Semua bulan';
      empty.innerHTML = `Belum ada entri ${label}. <button type="button" class="link-btn" id="invEmptyAdd">Tambah entri</button>`;
      document.getElementById('invEmptyAdd').addEventListener('click', () => {
        document.getElementById('invAddBtn').click();
      });
    }
  }
}

async function load() {
  try {
    await withLoading(() => inventoryStore.load(currentMonth()));
    setupItems();
    render();
    return true;
  } catch (error) {
    showToast(`Gagal memuat inventori: ${error.message}`, {
      error: true,
      action: { label: 'Coba lagi', onClick: () => load() },
    });
    return false;
  }
}

async function handleUpdate(id, field, value) {
  try {
    await inventoryStore.update(id, { [field]: value });
  } catch (error) {
    showToast(error.message, true);
    await load();
  }
}

async function handleDelete(id) {
  const removed = inventoryStore.entries.find(entry => entry.id === id);
  if (!removed) return;
  if (!confirm('Hapus entri stok ini?')) return;
  try {
    await inventoryStore.remove(id);
    render();
    showToast('Entri dihapus', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await inventoryStore.create(removed);
          render();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleAlert(id) {
  const entry = inventoryStore.entries.find(item => item.id === id);
  if (!entry) return;
  try {
    await inventoryStore.update(id, { alert: entry.alert ? 0 : 1 });
    render();
    showToast(entry.alert ? 'Tanda info supplier dihapus' : 'Ditandai info supplier');
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleCreate(data) {
  try {
    const saved = await inventoryStore.create(data);
    render();
    showToast('Entri stok berhasil disimpan');
    return saved;
  } catch (error) {
    throw error;
  }
}

function handleExport() {
  const rows = inventoryStore.visible(currentQuery(), currentItem());
  const headers = ['Tanggal', 'Item', 'Stock (kg)', 'Pagi (kg)', 'Sore (kg)', 'Sisa (kg)', 'Restock (kg)', 'Catatan', 'Alert'];
  const lines = [
    headers,
    ...rows.map(entry => [
      entry.date, entry.item_name, entry.stock_kg, entry.usage_am_kg, entry.usage_pm_kg,
      entry.sisa_kg, entry.restock_kg, entry.note, entry.alert ? 'info supplier' : '',
    ]),
  ];
  const csv = '\uFEFF' + lines
    .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `inventori-${currentMonth() || 'semua'}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
  showToast('File CSV berhasil diekspor');
}

function bindExportMenu() {
  const trigger = document.getElementById('invExportBtn');
  const menu = document.getElementById('invExportOptions');
  const wrapper = document.getElementById('invExportMenu');

  function close() {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }

  trigger.addEventListener('click', () => {
    const open = menu.hidden;
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
  });

  menu.addEventListener('click', event => {
    const format = event.target.dataset.export;
    if (!format) return;
    if (format === 'csv') handleExport();
    else if (format === 'ods') exportInventoryOds(currentQuery(), currentItem());
    else if (format === 'pdf') exportInventoryPdf(currentQuery(), currentItem());
    close();
    trigger.focus();
  });

  document.addEventListener('click', event => {
    if (!menu.hidden && !wrapper.contains(event.target)) close();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      close();
      trigger.focus();
    }
  });
}

function bindFilters() {
  const applySearch = debounce(() => render());
  document.getElementById('invSearch').addEventListener('input', applySearch);
  document.getElementById('invItemFilter').addEventListener('change', render);
  document.getElementById('invPrev').addEventListener('click', () => shiftMonth(-1));
  document.getElementById('invNext').addEventListener('click', () => shiftMonth(1));
  document.getElementById('invAllMonths').addEventListener('click', () => setMonth(''));
  document.getElementById('invDateChip').addEventListener('click', clearDateFilterAndRender);
  bindExportMenu();
}

export async function initInventory() {
  if (!bound) {
    initInventoryTableEvents({
      onUpdate: handleUpdate,
      onDelete: handleDelete,
      onAlert: handleAlert,
      onRender: render,
    });
    trendChart = initInventoryTrendEvents({ onSelectDate: handleSelectDate });
    bindFilters();
    bound = true;
    activeMonth = todayMonth();
    updateMonthLabel();
  }

  const ok = await load();
  return ok;
}
