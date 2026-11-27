import { inventoryApi } from '../api.js';
import { showToast } from '../toast.js';
import { inventoryStore } from './store.js';
import { renderTables, renderSummary, initInventoryTableEvents } from './render.js';
import { initInventoryModal } from './modal.js';
import { exportInventoryOds, exportInventoryPdf } from '../export/index.js';

let monthsReady = false;

function currentMonth() {
  return document.getElementById('invMonth').value || '';
}

function monthLabel(month) {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })
    .format(new Date(year, number - 1, 1));
}

async function refreshMonths() {
  const entries = await inventoryApi.list({});
  const months = [...new Set(entries.map(entry => entry.date.slice(0, 7)))].sort().reverse();
  const select = document.getElementById('invMonth');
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

function currentQuery() {
  return document.getElementById('invSearch').value;
}

function currentItem() {
  return document.getElementById('invItemFilter').value;
}

function render() {
  const visible = inventoryStore.visible(currentQuery(), currentItem());
  renderTables(visible, inventoryStore.items, inventoryStore.entries.length);
  renderSummary(inventoryStore.entries, inventoryStore.items);
}

async function load() {
  try {
    await inventoryStore.load(currentMonth());
    render();
    return true;
  } catch (error) {
    showToast(`Gagal memuat inventori: ${error.message}`, true);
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
  if (!confirm('Hapus entri stok ini?')) return;
  try {
    await inventoryStore.remove(id);
    await refreshMonths();
    render();
    showToast('Entri dihapus');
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
  await inventoryStore.create(data);
  await refreshMonths();
  render();
  showToast('Entri stok berhasil ditambahkan');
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

function bindFilters() {
  document.getElementById('invSearch').addEventListener('input', render);
  document.getElementById('invItemFilter').addEventListener('change', render);
  document.getElementById('invMonth').addEventListener('change', load);
  document.getElementById('invExportBtn').addEventListener('click', handleExport);
  document.getElementById('invExportOdsBtn').addEventListener('click', exportInventoryOds);
  document.getElementById('invExportPdfBtn').addEventListener('click', exportInventoryPdf);
}

export async function initInventory() {
  initInventoryTableEvents({
    onUpdate: handleUpdate,
    onDelete: handleDelete,
    onAlert: handleAlert,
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

  const filter = document.getElementById('invItemFilter');
  filter.innerHTML = '<option value="">Semua item</option>' + inventoryStore.items
    .map(item => `<option value="${item.id}">${item.name}</option>`)
    .join('');
  initInventoryModal(inventoryStore.items, handleCreate);
  return true;
}
