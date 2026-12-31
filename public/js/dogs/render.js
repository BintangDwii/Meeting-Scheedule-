import { escapeHtml, formatDate } from '../utils.js';
import { openCellEditor } from '../ui/cell-editor.js';
import { dogsStore } from './store.js';

const SAVE_DELAY = 300;
const pending = new Map();

const STATUS_CLASSES = {
  Aktif: 'dog-status-aktif',
  Masuk: 'dog-status-masuk',
  Diadopsi: 'dog-status-diadopsi',
  Mati: 'dog-status-mati',
  'Pindah Kamar': 'dog-status-pindah',
  'Sakit / Perawatan': 'dog-status-sakit',
  'Keluar / Lepas': 'dog-status-keluar',
};

export function dogStatusClass(status) {
  return STATUS_CLASSES[status] ?? '';
}

function cancelSave(key) {
  const timer = pending.get(key);
  if (timer) clearTimeout(timer);
  pending.delete(key);
}

function triggerHtml(dog, field, extraClass = '') {
  const value = dog[field];
  return `<button type="button" class="cell-trigger ${extraClass} ${value ? '' : 'empty'}" data-editor="${field}" data-value="${escapeHtml(value)}" title="Klik untuk mengedit teks lengkap">${value ? escapeHtml(value) : '—'}</button>`;
}

function optionsHtml(values, selected) {
  return values.map(value =>
    `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(value)}</option>`
  ).join('');
}

export function renderTable(visible, total, query = '', room = '', status = '') {
  const active = document.activeElement;
  const row = active?.closest?.('tr[data-id]');
  const focusKey = row && active.dataset?.field ? `${row.dataset.id}:${active.dataset.field}` : null;

  document.getElementById('dogRows').innerHTML = visible.map((dog, index) => `
    <tr data-id="${dog.id}">
      <td data-label="No.">${index + 1}</td>
      <td data-label="Nama Doggy">${triggerHtml(dog, 'name', 'dog-name-trigger')}</td>
      <td data-label="Kamar"><select class="dog-room" data-field="room" aria-label="Kamar">${optionsHtml(dogsStore.rooms, dog.room)}</select></td>
      <td data-label="Status"><select class="dog-status ${dogStatusClass(dog.status)}" data-field="status" aria-label="Status">${optionsHtml(dogsStore.statuses, dog.status)}</select></td>
      <td data-label="Tanggal Status"><input class="dog-date" type="date" data-field="status_date" value="${escapeHtml(dog.status_date)}" aria-label="Tanggal status"></td>
      <td data-label="Catatan">${triggerHtml(dog, 'notes')}</td>
      <td data-label="Riwayat"><button type="button" class="btn-light dog-history-btn" data-history="${dog.id}">Riwayat</button></td>
      <td data-label="Aksi"><div class="row-actions"><button class="icon-btn" data-delete="${dog.id}" title="Hapus doggy" aria-label="Hapus">✕</button></div></td>
    </tr>`).join('');

  const empty = document.getElementById('dogEmpty');
  empty.hidden = visible.length !== 0;
  if (!empty.hidden) {
    empty.innerHTML = (query || room || status)
      ? 'Tidak ada hasil untuk filter ini. <button type="button" class="link-btn" id="dogEmptyReset">Reset filter</button>'
      : 'Belum ada doggy. <button type="button" class="link-btn" id="dogEmptyAdd">Tambah doggy</button>';
  }
  document.getElementById('dogRowCount').textContent = `${visible.length} dari ${total} data`;

  if (focusKey) {
    const [id, field] = focusKey.split(':');
    document.querySelector(`tr[data-id="${id}"] [data-field="${field}"]`)?.focus();
  }
}

export function renderStats() {
  const stats = dogsStore.stats();
  document.getElementById('dogTotalCount').textContent = stats.total;
  document.getElementById('dogTotalNote').textContent = `${dogsStore.rooms.length} kamar terdaftar`;
  document.getElementById('dogAktifCount').textContent = stats.aktif;
  document.getElementById('dogMasukCount').textContent = stats.masuk;
  document.getElementById('dogAdopsiCount').textContent = stats.diadopsi;
  document.getElementById('dogSakitCount').textContent = stats.sakit;
  document.getElementById('dogMatiCount').textContent = stats.mati;
  document.getElementById('dogLainNote').textContent = `Pindah kamar & keluar: ${stats.lain}`;
}

export function renderRoomChips(activeRoom) {
  const counts = dogsStore.roomCounts();
  document.getElementById('dogRoomChips').innerHTML = counts.map(({ room, total, aktif }) => `
    <button type="button" class="dog-room-chip${activeRoom === room ? ' active' : ''}" data-room="${escapeHtml(room)}" aria-pressed="${activeRoom === room}">
      <span>${escapeHtml(room)}</span><b>${total}</b><small>${aktif} aktif</small>
    </button>`).join('');
}

export function renderFilterOptions() {
  const roomFilter = document.getElementById('dogRoomFilter');
  roomFilter.innerHTML = '<option value="">Semua kamar</option>'
    + dogsStore.rooms.map(room => `<option value="${escapeHtml(room)}">${escapeHtml(room)}</option>`).join('');
  const statusFilter = document.getElementById('dogStatusFilter');
  statusFilter.innerHTML = '<option value="">Semua status</option>'
    + dogsStore.statuses.map(status => `<option value="${escapeHtml(status)}">${escapeHtml(status)}</option>`).join('');
}

export function renderHistory(dog, history) {
  document.getElementById('dogHistoryTitle').textContent = `Riwayat · ${dog.name}`;
  document.getElementById('dogHistorySub').textContent = `${dog.room} · ${dog.status} sejak ${formatDate(dog.status_date)}`;
  document.getElementById('dogHistoryList').innerHTML = history.length
    ? history.map(entry => `
      <div class="dog-history-item">
        <div class="dog-history-dot ${dogStatusClass(entry.status)}"></div>
        <div class="dog-history-content">
          <div class="dog-history-top">
            <span class="dog-history-badge ${dogStatusClass(entry.status)}">${escapeHtml(entry.status)}</span>
            <span class="dog-history-date">${formatDate(entry.date)}</span>
          </div>
          <div class="dog-history-meta">${escapeHtml(entry.room)}${entry.note ? ` · ${escapeHtml(entry.note)}` : ''}</div>
        </div>
      </div>`).join('')
    : '<div class="empty">Belum ada riwayat status.</div>';
}

export function initTableEvents(handlers) {
  const tbody = document.getElementById('dogRows');

  tbody.addEventListener('input', event => {
    const field = event.target.dataset.field;
    if (!field || !['name', 'notes'].includes(field)) return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = Number(row.dataset.id);
    const key = `${id}:${field}`;
    cancelSave(key);
    pending.set(key, setTimeout(() => {
      pending.delete(key);
      handlers.onUpdate(id, field, event.target.value.trim());
    }, SAVE_DELAY));
  });

  tbody.addEventListener('change', event => {
    const field = event.target.dataset.field;
    if (!field) return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = Number(row.dataset.id);
    cancelSave(`${id}:${field}`);
    handlers.onUpdate(id, field, event.target.value);
  });

  tbody.addEventListener('click', event => {
    const trigger = event.target.closest('[data-editor]');
    if (trigger) {
      const row = trigger.closest('tr[data-id]');
      if (row) {
        openCellEditor({
          id: Number(row.dataset.id),
          field: trigger.dataset.editor,
          value: trigger.dataset.value,
          anchor: trigger,
          onSave: handlers.onEdit,
        });
      }
      return;
    }
    const historyId = event.target.dataset.history;
    if (historyId !== undefined) {
      handlers.onHistory(Number(historyId));
      return;
    }
    const deleteId = event.target.dataset.delete;
    if (deleteId !== undefined) handlers.onDelete(Number(deleteId));
  });
}
