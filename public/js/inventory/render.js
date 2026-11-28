import { escapeHtml } from '../utils.js';

const SAVE_DELAY = 300;
const LOW_STOCK_LIMIT = 20;
const pending = new Map();

export function formatKg(value) {
  const number = Number(value) || 0;
  return `${Math.round(number * 1000) / 1000} kg`;
}

function sisaClass(value) {
  if (value < 0) return 'negative';
  if (value <= LOW_STOCK_LIMIT) return 'low';
  return '';
}

function cancelSave(key) {
  const timer = pending.get(key);
  if (timer) clearTimeout(timer);
  pending.delete(key);
}

function readNumber(row, field) {
  return Number(row.querySelector(`[data-field="${field}"]`)?.value ?? 0) || 0;
}

function updateSisaBadge(row) {
  const badge = row.querySelector('[data-sisa]');
  if (!badge) return;
  const sisa = readNumber(row, 'stock_kg')
    - readNumber(row, 'usage_am_kg')
    - readNumber(row, 'usage_pm_kg');
  badge.textContent = formatKg(sisa);
  badge.className = `sisa-badge ${sisaClass(sisa)}`.trim();
}

function rowHtml(entry) {
  const sisa = Number(entry.sisa_kg);
  const restock = Number(entry.restock_kg);
  return `<tr data-id="${entry.id}" class="${entry.alert ? 'alert-row' : ''}">
    <td><input class="inv-date" type="date" data-field="date" value="${escapeHtml(entry.date)}" aria-label="Tanggal"></td>
    <td><input class="inv-num" type="number" min="0" step="0.001" data-field="stock_kg" value="${entry.stock_kg}" aria-label="Stock"></td>
    <td><input class="inv-num" type="number" min="0" step="0.001" data-field="usage_am_kg" value="${entry.usage_am_kg}" aria-label="Pagi"></td>
    <td><input class="inv-num" type="number" min="0" step="0.001" data-field="usage_pm_kg" value="${entry.usage_pm_kg}" aria-label="Sore"></td>
    <td><span class="sisa-badge ${sisaClass(sisa)}" data-sisa>${formatKg(sisa)}</span></td>
    <td><input class="inv-num ${restock > 0 ? 'has-restock' : ''}" type="number" min="0" step="0.001" data-field="restock_kg" value="${restock}" aria-label="Restock"></td>
    <td><input class="inv-note" data-field="note" value="${escapeHtml(entry.note)}" aria-label="Catatan"></td>
    <td><div class="row-actions">
      <button class="icon-btn ${entry.alert ? 'alert-on' : ''}" data-alert="${entry.id}" title="Info supplier" aria-label="Info supplier">⚑</button>
      <button class="icon-btn" data-delete="${entry.id}" title="Hapus entri" aria-label="Hapus">✕</button>
    </div></td>
  </tr>`;
}

export function renderTables(visible, items, total) {
  const active = document.activeElement;
  const row = active?.closest?.('tr[data-id]');
  const focusKey = row && active.dataset?.field ? `${row.dataset.id}:${active.dataset.field}` : null;

  document.getElementById('inventoryGrid').innerHTML = items.map(item => {
    const rows = visible.filter(entry => entry.item_id === item.id);
    return `<div class="inv-card">
      <div class="inv-card-head">
        <span class="inv-card-title">${escapeHtml(item.name)}</span>
        <span class="inv-card-meta">${rows.length} entri</span>
      </div>
      <div class="table-wrap"><table class="inv-table">
        <thead><tr>
          <th>Tanggal</th><th>Stock (kg)</th><th>Pagi</th><th>Sore</th>
          <th>Sisa</th><th>Restock</th><th>Catatan</th><th>Aksi</th>
        </tr></thead>
        <tbody>${rows.map(rowHtml).join('')}</tbody>
      </table></div>
    </div>`;
  }).join('');
  document.getElementById('invEmpty').hidden = visible.length !== 0;
  document.getElementById('invRowCount').textContent = `${visible.length} dari ${total} data`;

  if (focusKey) {
    const [id, field] = focusKey.split(':');
    document.querySelector(`tr[data-id="${id}"] [data-field="${field}"]`)?.focus();
  }
}

export function renderTrend(entries) {
  const totals = new Map();
  for (const entry of entries) {
    totals.set(entry.date, (totals.get(entry.date) ?? 0) + (Number(entry.sisa_kg) || 0));
  }
  const rows = [...totals].sort(([a], [b]) => a.localeCompare(b));
  const container = document.getElementById('invTrend');
  const badge = document.getElementById('invLowBadge');

  if (!rows.length) {
    container.innerHTML = '<p class="empty">Belum ada data stok untuk periode ini.</p>';
    badge.textContent = '0 hari menipis';
    return;
  }

  const max = Math.max(...rows.map(([, value]) => value), 1);
  const lowDates = new Set(entries
    .filter(entry => Number(entry.sisa_kg) <= LOW_STOCK_LIMIT)
    .map(entry => entry.date));
  const lowDays = rows.filter(([date]) => lowDates.has(date)).length;
  container.innerHTML = rows.map(([date, value]) => `
    <div class="trend-col" title="${escapeHtml(date)}: ${formatKg(value)}">
      <div class="trend-bar${lowDates.has(date) ? ' low' : ''}" style="height:${Math.max(6, Math.round(value / max * 100))}%"></div>
      <span class="trend-label">${escapeHtml(date.slice(5))}</span>
    </div>`).join('');
  badge.textContent = `${lowDays} hari menipis`;
}

export function renderSummary(entries, items) {
  const latest = new Map();
  for (const entry of entries) {
    const current = latest.get(entry.item_id);
    if (!current || entry.date > current.date) latest.set(entry.item_id, entry);
  }

  const setItem = (name, valueId, noteId) => {
    const item = items.find(entry => entry.name === name);
    const entry = item ? latest.get(item.id) : null;
    document.getElementById(valueId).textContent = entry ? formatKg(entry.sisa_kg) : '—';
    document.getElementById(noteId).textContent = entry
      ? `Sisa per ${entry.date}${entry.alert ? ' · info supplier' : ''}`
      : 'Belum ada data';
  };

  setItem('Daging', 'invDagingSisa', 'invDagingNote');
  setItem('Beras', 'invBerasSisa', 'invBerasNote');
  document.getElementById('invRestockCount').textContent = formatKg(
    entries.reduce((sum, entry) => sum + Number(entry.restock_kg), 0)
  );
  const lowCount = [...latest.values()].filter(entry => Number(entry.sisa_kg) <= LOW_STOCK_LIMIT).length;
  const flagged = entries.filter(entry => entry.alert).length;
  document.getElementById('invAlertCount').textContent = lowCount;
  document.getElementById('invAlertNote').textContent = `${flagged} info supplier · batas ${LOW_STOCK_LIMIT} kg`;
}

export function initInventoryTableEvents(handlers) {
  const grid = document.getElementById('inventoryGrid');

  grid.addEventListener('input', event => {
    const field = event.target.dataset.field;
    if (!field) return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = Number(row.dataset.id);
    const value = field === 'note' ? event.target.value : Number(event.target.value);
    updateSisaBadge(row);
    const key = `${id}:${field}`;
    cancelSave(key);
    pending.set(key, setTimeout(() => {
      pending.delete(key);
      handlers.onUpdate(id, field, value);
    }, SAVE_DELAY));
  });

  grid.addEventListener('change', event => {
    const field = event.target.dataset.field;
    if (!field) return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = Number(row.dataset.id);
    const value = field === 'note' ? event.target.value : Number(event.target.value);
    cancelSave(`${id}:${field}`);
    updateSisaBadge(row);
    handlers.onUpdate(id, field, value);
    if (field === 'date') handlers.onRender();
  });

  grid.addEventListener('click', event => {
    const alertId = event.target.dataset.alert;
    if (alertId !== undefined) {
      handlers.onAlert(Number(alertId));
      return;
    }
    const deleteId = event.target.dataset.delete;
    if (deleteId !== undefined) handlers.onDelete(Number(deleteId));
  });
}
