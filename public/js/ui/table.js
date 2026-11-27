import { dayName, escapeHtml, statusClass, STATUSES } from '../utils.js';

const SAVE_DELAY = 300;
const pending = new Map();

function cancelSave(key) {
  const timer = pending.get(key);
  if (timer) clearTimeout(timer);
  pending.delete(key);
}

export function renderTable(visible, total) {
  document.getElementById('meetingRows').innerHTML = visible.map((meeting, index) => `
    <tr data-id="${meeting.id}">
      <td>${String(index + 1).padStart(2, '0')}</td>
      <td><input class="date" type="date" data-field="date" value="${escapeHtml(meeting.date)}" aria-label="Tanggal"></td>
      <td style="color:#7b8497;white-space:nowrap">${escapeHtml(dayName(meeting.date))}</td>
      <td><input type="time" data-field="time" value="${escapeHtml(meeting.time)}" aria-label="Jam"></td>
      <td><input class="agenda" data-field="agenda" value="${escapeHtml(meeting.agenda)}" aria-label="Agenda"></td>
      <td><input class="people" data-field="people" value="${escapeHtml(meeting.people)}" aria-label="Peserta"></td>
      <td><input class="place" data-field="place" value="${escapeHtml(meeting.place)}" aria-label="Lokasi"></td>
      <td><select class="status ${statusClass(meeting.status)}" data-field="status" aria-label="Status">
        ${STATUSES.map(status => `<option ${meeting.status === status ? 'selected' : ''}>${status}</option>`).join('')}
      </select></td>
      <td><input class="notes" data-field="notes" value="${escapeHtml(meeting.notes)}" aria-label="Catatan"></td>
      <td><div class="row-actions"><button class="icon-btn" data-delete="${meeting.id}" title="Hapus meeting" aria-label="Hapus">✕</button></div></td>
    </tr>`).join('');
  document.getElementById('emptyState').hidden = visible.length !== 0;
  document.getElementById('rowCount').textContent = `${visible.length} dari ${total} data`;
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
    const id = event.target.dataset.delete;
    if (id === undefined) return;
    handlers.onDelete(Number(id));
  });
}
