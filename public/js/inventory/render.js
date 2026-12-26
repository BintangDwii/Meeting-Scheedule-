import { escapeHtml } from '../utils.js';

const SAVE_DELAY = 300;
const WARNING_STOCK_LIMIT = 40;
const LOW_STOCK_LIMIT = 20;
const pending = new Map();
let trendPoints = new Map();

export function formatKg(value) {
  const number = Number(value) || 0;
  return `${Math.round(number * 1000) / 1000} kg`;
}

export function stockLevel(value) {
  const number = Number(value) || 0;
  if (number <= LOW_STOCK_LIMIT) return 'low';
  if (number < WARNING_STOCK_LIMIT) return 'warn';
  return '';
}

function worstLevel(items) {
  if (items.some(item => stockLevel(item.sisa) === 'low')) return 'low';
  if (items.some(item => stockLevel(item.sisa) === 'warn')) return 'warn';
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
  badge.className = `sisa-badge ${stockLevel(sisa)}`.trim();
}

function rowHtml(entry, selectedIds) {
  const sisa = Number(entry.sisa_kg);
  const restock = Number(entry.restock_kg);
  return `<tr data-id="${entry.id}" class="${entry.alert ? 'alert-row' : ''}">
    <td class="col-select"><input type="checkbox" class="row-check" data-select="${entry.id}"${selectedIds.has(entry.id) ? ' checked' : ''} aria-label="Pilih entri"></td>
    <td><input class="inv-date" type="date" data-field="date" value="${escapeHtml(entry.date)}" aria-label="Tanggal"></td>
    <td><input class="inv-num" type="number" min="0" step="0.001" data-field="stock_kg" value="${entry.stock_kg}" aria-label="Stock"></td>
    <td><input class="inv-num" type="number" min="0" step="0.001" data-field="usage_am_kg" value="${entry.usage_am_kg}" aria-label="Pagi"></td>
    <td><input class="inv-num" type="number" min="0" step="0.001" data-field="usage_pm_kg" value="${entry.usage_pm_kg}" aria-label="Sore"></td>
    <td><span class="sisa-badge ${stockLevel(sisa)}" data-sisa>${formatKg(sisa)}</span></td>
    <td><input class="inv-num ${restock > 0 ? 'has-restock' : ''}" type="number" min="0" step="0.001" data-field="restock_kg" value="${restock}" aria-label="Restock"></td>
    <td><input class="inv-note" data-field="note" value="${escapeHtml(entry.note)}" aria-label="Catatan"></td>
    <td><div class="row-actions">
      <button class="icon-btn ${entry.alert ? 'alert-on' : ''}" data-alert="${entry.id}" title="Info supplier" aria-label="Info supplier">⚑</button>
      <button class="icon-btn" data-delete="${entry.id}" title="Hapus entri" aria-label="Hapus">✕</button>
    </div></td>
  </tr>`;
}

function tableHtml(item, rows, selectedIds, tableClass = 'inv-table') {
  const allChecked = rows.length > 0 && rows.every(entry => selectedIds.has(entry.id));
  return `<table class="${tableClass}">
    <thead><tr>
      <th class="col-select"><input type="checkbox" class="row-check" data-select-all="${item.id}"${allChecked ? ' checked' : ''} aria-label="Pilih semua entri ${escapeHtml(item.name)}"></th>
      <th>Tanggal</th><th>Stock (kg)</th><th>Pagi</th><th>Sore</th>
      <th>Sisa</th><th>Restock</th><th>Catatan</th><th>Aksi</th>
    </tr></thead>
    <tbody>${rows.map(entry => rowHtml(entry, selectedIds)).join('')}</tbody>
  </table>`;
}

function focusKeyIn(container) {
  const active = document.activeElement;
  const row = active?.closest?.('tr[data-id]');
  return row && active.dataset?.field && container.contains(row)
    ? `${row.dataset.id}:${active.dataset.field}`
    : null;
}

function restoreFocus(container, focusKey) {
  if (!focusKey) return;
  const [id, field] = focusKey.split(':');
  container.querySelector(`tr[data-id="${id}"] [data-field="${field}"]`)?.focus();
}

export function renderTables(visible, items, total, selectedIds = new Set()) {
  const grid = document.getElementById('inventoryGrid');
  const focusKey = focusKeyIn(grid);

  grid.innerHTML = items.map(item => {
    const rows = visible.filter(entry => entry.item_id === item.id);
    return `<div class="inv-card">
      <div class="inv-card-head">
        <div class="inv-card-heading">
          <span class="inv-card-title">${escapeHtml(item.name)}</span>
          <span class="inv-card-meta">${rows.length} entri</span>
        </div>
        <button class="btn-light inv-expand-btn" type="button" data-expand="${item.id}" title="Buka tabel penuh ${escapeHtml(item.name)}" aria-label="Buka tabel penuh ${escapeHtml(item.name)}">⤢ Tabel Penuh</button>
      </div>
      <div class="table-wrap">${tableHtml(item, rows, selectedIds)}</div>
    </div>`;
  }).join('');
  document.getElementById('invEmpty').hidden = visible.length !== 0;
  document.getElementById('invRowCount').textContent = `${visible.length} dari ${total} data`;

  restoreFocus(grid, focusKey);
}

export function renderFullTable(item, rows, selectedIds = new Set()) {
  const container = document.getElementById('invFullTable');
  const focusKey = focusKeyIn(container);
  const scrollTop = container.scrollTop;

  document.getElementById('invFullTitle').textContent = `Tabel Penuh · ${item.name}`;
  document.getElementById('invFullMeta').textContent = `${rows.length} entri · klik kolom untuk mengedit`;
  container.innerHTML = tableHtml(item, rows, selectedIds, 'inv-table inv-table-full');
  container.hidden = rows.length === 0;
  const empty = document.getElementById('invFullEmpty');
  empty.hidden = rows.length !== 0;
  document.getElementById('invFullRowCount').textContent = `${rows.length} data`;

  container.scrollTop = scrollTop;
  restoreFocus(container, focusKey);
}

export function renderTrend(entries, activeDate = '') {
  const totals = new Map();
  const details = new Map();
  for (const entry of entries) {
    const sisa = Number(entry.sisa_kg) || 0;
    totals.set(entry.date, (totals.get(entry.date) ?? 0) + sisa);
    if (!details.has(entry.date)) details.set(entry.date, new Map());
    const items = details.get(entry.date);
    const current = items.get(entry.item_id);
    items.set(entry.item_id, {
      name: entry.item_name,
      sisa: (current?.sisa ?? 0) + sisa,
    });
  }
  const rows = [...totals].sort(([a], [b]) => a.localeCompare(b));
  const container = document.getElementById('invTrend');
  const badge = document.getElementById('invLowBadge');

  trendPoints = new Map(rows.map(([date, total]) => {
    const items = [...details.get(date).values()];
    return [date, { date, total, level: worstLevel(items), items }];
  }));

  if (!rows.length) {
    container.innerHTML = '<p class="empty">Belum ada data stok untuk periode ini.</p>';
    badge.textContent = '0 hari menipis';
    badge.classList.remove('has-red');
    return;
  }

  const max = Math.max(...rows.map(([, value]) => value), 1);
  const levels = [...trendPoints.values()];
  const redDays = levels.filter(point => point.level === 'low').length;
  const yellowDays = levels.filter(point => point.level === 'warn').length;
  const parts = [];
  if (redDays) parts.push(`${redDays} hari merah`);
  if (yellowDays) parts.push(`${yellowDays} hari kuning`);
  badge.textContent = parts.length ? parts.join(' · ') : '0 hari menipis';
  badge.classList.toggle('has-red', redDays > 0);

  container.innerHTML = rows.map(([date, value], index) => {
    const level = trendPoints.get(date).level;
    const active = date === activeDate ? ' active' : '';
    const height = Math.max(6, Math.round(value / max * 100));
    return `<div class="trend-col${active}" data-date="${escapeHtml(date)}">
      <div class="trend-bar ${level}" style="height:${height}%;--i:${index}"></div>
      <span class="trend-label">${escapeHtml(date.slice(5))}</span>
    </div>`;
  }).join('');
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
  const latestValues = [...latest.values()];
  const lowCount = latestValues.filter(entry => Number(entry.sisa_kg) < WARNING_STOCK_LIMIT).length;
  const redCount = latestValues.filter(entry => Number(entry.sisa_kg) <= LOW_STOCK_LIMIT).length;
  const flagged = entries.filter(entry => entry.alert).length;
  document.getElementById('invAlertCount').textContent = lowCount;
  document.getElementById('invAlertNote').textContent = `${redCount} merah · ${lowCount - redCount} kuning · ${flagged} supplier`;
}

export function initInventoryTableEvents(handlers) {
  const inInventoryTable = target => Boolean(target.closest?.('#inventoryGrid, #invFullTable'));

  document.addEventListener('input', event => {
    if (!inInventoryTable(event.target)) return;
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

  document.addEventListener('change', event => {
    if (!inInventoryTable(event.target)) return;
    const selectId = event.target.dataset.select;
    if (selectId !== undefined) {
      handlers.onSelect(Number(selectId), event.target.checked);
      return;
    }
    const selectAllId = event.target.dataset.selectAll;
    if (selectAllId !== undefined) {
      handlers.onSelectAll(Number(selectAllId), event.target.checked);
      return;
    }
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

  document.addEventListener('click', event => {
    if (!inInventoryTable(event.target)) return;
    const expandId = event.target.dataset.expand;
    if (expandId !== undefined) {
      handlers.onExpand(Number(expandId));
      return;
    }
    const alertId = event.target.dataset.alert;
    if (alertId !== undefined) {
      handlers.onAlert(Number(alertId));
      return;
    }
    const deleteId = event.target.dataset.delete;
    if (deleteId !== undefined) handlers.onDelete(Number(deleteId));
  });
}

export function initInventoryTrendEvents(handlers) {
  const body = document.getElementById('invTrend');
  const panel = document.querySelector('.trend-panel');
  const tip = document.getElementById('invTrendTip');
  let tipContent = '';
  let pinnedDate = '';

  function tipHtml(point) {
    const status = point.level === 'low'
      ? `Ada item ≤${LOW_STOCK_LIMIT} kg`
      : point.level === 'warn'
        ? `Ada item &lt;${WARNING_STOCK_LIMIT} kg`
        : `Semua item ≥${WARNING_STOCK_LIMIT} kg`;
    const items = point.items.map(item => `
      <div class="trend-tip-item"><span class="trend-tip-dot ${stockLevel(item.sisa)}"></span>${escapeHtml(item.name)} <b>${formatKg(item.sisa)}</b></div>`).join('');
    return `<div class="trend-tip-date">${escapeHtml(point.date)}</div>
      <div class="trend-tip-total">${formatKg(point.total)}</div>
      <span class="trend-tip-status ${point.level}">${status}</span>
      <div class="trend-tip-items">${items}</div>`;
  }

  function place(clientX, clientY) {
    const area = panel.getBoundingClientRect();
    const size = tip.getBoundingClientRect();
    const left = Math.min(Math.max(clientX - area.left + 12, 8), Math.max(8, area.width - size.width - 8));
    let top = clientY - area.top - size.height - 12;
    if (top < 8) top = clientY - area.top + 16;
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.min(top, Math.max(8, area.height - size.height - 8))}px`;
  }

  function show(date, clientX, clientY) {
    const point = trendPoints.get(date);
    if (!point) return;
    const html = tipHtml(point);
    if (tipContent !== html) {
      tip.innerHTML = html;
      tipContent = html;
    }
    tip.hidden = false;
    place(clientX, clientY);
  }

  function anchor(date) {
    const col = [...body.querySelectorAll('.trend-col')].find(element => element.dataset.date === date);
    if (!col) return;
    const rect = col.getBoundingClientRect();
    show(date, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  function hide() {
    tip.hidden = true;
    tipContent = '';
  }

  body.addEventListener('mousemove', event => {
    const col = event.target.closest('.trend-col');
    if (col) show(col.dataset.date, event.clientX, event.clientY);
  });

  body.addEventListener('mouseleave', () => {
    if (pinnedDate) anchor(pinnedDate);
    else hide();
  });

  body.addEventListener('click', event => {
    const col = event.target.closest('.trend-col');
    if (!col) return;
    pinnedDate = handlers.onSelectDate(col.dataset.date);
    if (pinnedDate) anchor(pinnedDate);
    else hide();
  });

  return {
    clear() {
      pinnedDate = '';
      hide();
    },
  };
}
