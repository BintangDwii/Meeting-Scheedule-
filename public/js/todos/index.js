import { showToast } from '../toast.js';
import { debounce } from '../utils.js';
import { todosStore } from './store.js';
import { renderTable, initTableEvents } from './render.js';
import { initTodosModal, openTodoModal } from './modal.js';

let bound = false;
let refreshCalendar = () => {};

export function setCalendarRefresh(fn) {
  refreshCalendar = fn;
}

function currentQuery() {
  return document.getElementById('todoSearch').value;
}

function currentStatus() {
  return document.getElementById('todoStatus').value;
}

export function render() {
  const visible = todosStore.visible(currentQuery(), currentStatus());
  renderTable(visible, todosStore.todos.length);

  const empty = document.getElementById('todoEmpty');
  if (!empty.hidden) {
    empty.innerHTML = 'Belum ada todo. <button type="button" class="link-btn" id="todoEmptyAdd">Tambah todo</button>';
    document.getElementById('todoEmptyAdd').addEventListener('click', () => openTodoModal());
  }
}

async function handleUpdate(id, field, value) {
  const target = { todoTitle: 'title', todoNotes: 'notes' }[field] ?? field;
  try {
    await todosStore.update(id, { [target]: value });
    render();
    refreshCalendar();
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleDelete(id) {
  const removed = todosStore.todos.find(todo => todo.id === id);
  if (!removed) return;
  if (!confirm('Hapus todo ini?')) return;
  try {
    await todosStore.remove(id);
    render();
    refreshCalendar();
    showToast('Todo dihapus', {
      action: {
        label: 'Urungkan',
        onClick: async () => {
          await todosStore.create(removed);
          render();
          refreshCalendar();
        },
      },
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleSubmit(data) {
  if (data.id) {
    await todosStore.update(data.id, data);
    showToast('Todo diperbarui');
  } else {
    await todosStore.create(data);
    showToast('Todo berhasil ditambahkan');
  }
  render();
  refreshCalendar();
}

export function initTodos() {
  if (!bound) {
    initTableEvents({
      onUpdate: handleUpdate,
      onEdit: handleUpdate,
      onEditTodo: id => {
        const todo = todosStore.todos.find(item => item.id === id);
        if (todo) openTodoModal(todo);
      },
      onDelete: handleDelete,
      onRender: render,
    });
    initTodosModal(handleSubmit);
    document.getElementById('todoSearch').addEventListener('input', debounce(render));
    document.getElementById('todoStatus').addEventListener('change', render);
    bound = true;
  }
  render();
}
