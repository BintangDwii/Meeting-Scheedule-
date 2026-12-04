import { dayName, escapeHtml } from '../utils.js';
import { openCellEditor } from '../ui/cell-editor.js';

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

  document.getElementById('todoRows').innerHTML = visible.map((todo, index) => `
    <tr data-id="${todo.id}">
      <td data-label="No.">${String(index + 1).padStart(2, '0')}</td>
      <td data-label="Tanggal"><input type="date" class="todo-date" data-field="date" value="${escapeHtml(todo.date)}" aria-label="Tanggal"></td>
      <td data-label="Hari" style="color:var(--muted);white-space:nowrap">${escapeHtml(dayName(todo.date))}</td>
      <td data-label="Judul"><button type="button" class="cell-trigger agenda-trigger ${todo.title ? '' : 'empty'}" data-editor="todoTitle" data-value="${escapeHtml(todo.title)}" title="Klik untuk mengedit teks lengkap">${todo.title ? escapeHtml(todo.title) : '—'}</button></td>
      <td data-label="Item"><input class="todo-item" data-field="item" list="todoItems" value="${escapeHtml(todo.item)}" aria-label="Item"></td>
      <td data-label="Catatan"><button type="button" class="cell-trigger ${todo.notes ? '' : 'empty'}" data-editor="todoNotes" data-value="${escapeHtml(todo.notes)}" title="Klik untuk mengedit teks lengkap">${todo.notes ? escapeHtml(todo.notes) : '—'}</button></td>
      <td data-label="Status"><select class="todo-status ${todo.done ? 'status-completed' : 'status-planned'}" data-field="done" aria-label="Status todo">
        <option value="0" ${todo.done ? '' : 'selected'}>Belum</option>
        <option value="1" ${todo.done ? 'selected' : ''}>Selesai</option>
      </select></td>
      <td data-label="Aksi"><div class="row-actions"><button class="icon-btn" data-edit="${todo.id}" title="Edit todo" aria-label="Edit todo">✎</button><button class="icon-btn" data-delete="${todo.id}" title="Hapus todo" aria-label="Hapus todo">✕</button></div></td>
    </tr>`).join('');
  document.getElementById('todoEmpty').hidden = visible.length !== 0;
  document.getElementById('todoRowCount').textContent = `${visible.length} dari ${total} data`;

  if (focusKey) {
    const [id, field] = focusKey.split(':');
    document.querySelector(`tr[data-id="${id}"] [data-field="${field}"]`)?.focus();
  }
}

export function initTableEvents(handlers) {
  const tbody = document.getElementById('todoRows');

  tbody.addEventListener('input', event => {
    const field = event.target.dataset.field;
    if (!field || field === 'done') return;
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
    const value = field === 'done' ? (event.target.value === '1' ? 1 : 0) : event.target.value;
    handlers.onUpdate(id, field, value);
    if (field === 'done') {
      event.target.className = `todo-status ${value ? 'status-completed' : 'status-planned'}`;
    }
    if (field === 'date' || field === 'done') handlers.onRender();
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
    const editId = event.target.dataset.edit;
    if (editId !== undefined) {
      handlers.onEditTodo(Number(editId));
      return;
    }
    const id = event.target.dataset.delete;
    if (id !== undefined) handlers.onDelete(Number(id));
  });
}
