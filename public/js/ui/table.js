import { dayName, escapeHtml, statusClass, STATUSES } from '../utils.js';
import { openCellEditor } from './cell-editor.js';

const SAVE_DELAY = 300;
const pending = new Map();

function cancelSave(key) {
  const timer = pending.get(key);
  if (timer) clearTimeout(timer);
  pending.delete(key);
}

export function renderTable(visible, total) {
  const active = document.activeElement;
  const row = active?.closest?.('tr[data-id]');
  const focusKey = row && active.dataset?.field ? `${row.dataset.id}:${active.dataset.field}` : null;

  document.getElementById('meetingRows').innerHTML = visible.map((meeting, index) => `
    <tr data-id="${meeting.id}">
      <td data-label="No.">${String(index + 1).padStart(2, '0')}</td>
      <td data-label="Tanggal"><input class="date" type="date" data-field="date" value="${escapeHtml(meeting.date)}" aria-label="Tanggal"></td>
      <td data-label="Hari" style="color:var(--muted);white-space:nowrap">${escapeHtml(dayName(meeting.date))}</td>
      <td data-label="Jam"><input type="time" data-field="time" value="${escapeHtml(meeting.time)}" aria-label="Jam"></td>
      <td data-label="Agenda"><button type="button" class="cell-trigger agenda-trigger ${meeting.agenda ? '' : 'empty'}" data-editor="agenda" data-value="${escapeHtml(meeting.agenda)}" title="Klik untuk mengedit teks lengkap">${meeting.agenda ? escapeHtml(meeting.agenda) : '—'}</button></td>
      <td data-label="Peserta"><input class="people" data-field="people" value="${escapeHtml(meeting.people)}" aria-label="Peserta"></td>
      <td data-label="Lokasi"><input class="place" data-field="place" value="${escapeHtml(meeting.place)}" aria-label="Lokasi"></td>
      <td data-label="Status"><select class="status ${statusClass(meeting.status)}" data-field="status" aria-label="Status">
        ${STATUSES.map(status => `<option ${meeting.status === status ? 'selected' : ''}>${status}</option>`).join('')}
      </select></td>
      <td data-label="Catatan"><button type="button" class="cell-trigger ${meeting.notes ? '' : 'empty'}" data-editor="notes" data-value="${escapeHtml(meeting.notes)}" title="Klik untuk mengedit teks lengkap">${meeting.notes ? escapeHtml(meeting.notes) : '—'}</button></td>
      <td data-label="Aksi"><div class="row-actions"><button class="icon-btn" data-delete="${meeting.id}" title="Hapus meeting" aria-label="Hapus">✕</button></div></td>
    </tr>`).join('');
  document.getElementById('emptyState').hidden = visible.length !== 0;
  document.getElementById('rowCount').textContent = `${visible.length} dari ${total} data`;

  if (focusKey) {
    const [id, field] = focusKey.split(':');
    const target = document.querySelector(`tr[data-id="${id}"] [data-field="${field}"]`);
    if (target) target.focus();
  }
}

export function initTable(handlers) {
  const tbody = document.getElementById('meetingRows');

  tbody.addEventListener('input', event => {
    const field = event.target.dataset.field;
    if (!field || field === 'status') return;
    const row = event.target.closest('tr[data-id]');
    if (!row) return;
    const id = Number(row.dataset.id);
    const value = event.target.value;
    const key = `${id}:${field}`;
    cancelSave(key);
    pending.set(key, setTimeout(() => {
      pending.delete(key);
      handlers.onUpdate(id, field, value);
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
    if (field === 'status') {
      event.target.className = `status ${statusClass(event.target.value)}`;
      handlers.onStats();
    }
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
