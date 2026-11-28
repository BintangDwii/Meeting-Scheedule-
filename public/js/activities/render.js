import { escapeHtml } from '../utils.js';
import { openCellEditor } from '../ui/cell-editor.js';

const SAVE_DELAY = 300;
const pending = new Map();

function cancelSave(key) {
  const timer = pending.get(key);
  if (timer) clearTimeout(timer);
  pending.delete(key);
}

function triggerHtml(activity, field, extraClass = '') {
  const value = activity[field];
  return `<button type="button" class="cell-trigger ${extraClass} ${value ? '' : 'empty'}" data-editor="${field}" data-value="${escapeHtml(value)}" title="Klik untuk mengedit teks lengkap">${value ? escapeHtml(value) : '—'}</button>`;
}

export function renderTable(visible, total) {
  const active = document.activeElement;
  const row = active?.closest?.('tr[data-id]');
  const focusKey = row && active.dataset?.field ? `${row.dataset.id}:${active.dataset.field}` : null;

  document.getElementById('activityRows').innerHTML = visible.map(activity => `
    <tr data-id="${activity.id}">
      <td data-label="Tanggal"><input class="act-date" type="date" data-field="date" value="${escapeHtml(activity.date)}" aria-label="Tanggal"></td>
      <td data-label="Kegiatan">${triggerHtml(activity, 'title', 'agenda-trigger')}</td>
      <td data-label="Keterangan">${triggerHtml(activity, 'description')}</td>
      <td data-label="Aksi"><div class="row-actions"><button class="icon-btn" data-delete="${activity.id}" title="Hapus kegiatan" aria-label="Hapus">✕</button></div></td>
    </tr>`).join('');
  document.getElementById('actEmpty').hidden = visible.length !== 0;
  document.getElementById('actRowCount').textContent = `${visible.length} dari ${total} data`;

  if (focusKey) {
    const [id, field] = focusKey.split(':');
    document.querySelector(`tr[data-id="${id}"] [data-field="${field}"]`)?.focus();
  }
}

export function renderSummaryStats(entries, period) {
  const dates = new Set(entries.map(activity => activity.date));
  const days = dates.size;
  const latest = entries.reduce((best, activity) =>
    !best || activity.date > best.date ? activity : best, null);

  document.getElementById('actTotalCount').textContent = entries.length;
  document.getElementById('actTotalNote').textContent = period;
  document.getElementById('actDaysCount').textContent = days;
  document.getElementById('actAverageCount').textContent = days ? (entries.length / days).toFixed(1) : '0';
  document.getElementById('actLatestDate').textContent = latest
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(`${latest.date}T00:00:00`))
    : '—';
  document.getElementById('actLatestNote').textContent = latest ? `${latest.title} · ${latest.date}` : 'Belum ada data';
}

export function initTableEvents(handlers) {
  const tbody = document.getElementById('activityRows');

  tbody.addEventListener('input', event => {
    const field = event.target.dataset.field;
    if (!field) return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = Number(row.dataset.id);
    const key = `${id}:${field}`;
    cancelSave(key);
    pending.set(key, setTimeout(() => {
      pending.delete(key);
      handlers.onUpdate(id, field, event.target.value);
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
    if (field === 'date') handlers.onRender();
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
    const id = event.target.dataset.delete;
    if (id === undefined) return;
    handlers.onDelete(Number(id));
  });
}
