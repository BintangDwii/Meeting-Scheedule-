import { showToast } from '../toast.js';

const backdrop = document.getElementById('todoModalBackdrop');
const form = document.getElementById('todoForm');
const errorBox = document.getElementById('todoFormError');
const formTitle = document.getElementById('todoFormTitle');
const submitButton = document.getElementById('todoSubmitBtn');
let onSubmit = async () => {};
let lastFocused = null;
let editingId = null;

function closeModal() {
  backdrop.classList.remove('open');
  if (lastFocused?.isConnected) lastFocused.focus();
  lastFocused = null;
}

export function openTodoModal(todo = {}) {
  lastFocused = document.activeElement;
  editingId = todo.id ? Number(todo.id) : null;
  formTitle.textContent = editingId ? 'Edit Todo' : 'Tambah Todo';
  submitButton.textContent = editingId ? 'Simpan Perubahan' : 'Simpan Todo';
  form.reset();
  errorBox.hidden = true;
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  document.getElementById('todoDate').value = todo.date || localDate.toISOString().slice(0, 10);
  document.getElementById('todoTitle').value = todo.title || '';
  document.getElementById('todoItem').value = todo.item || '';
  document.getElementById('todoNotes').value = todo.notes || '';
  document.getElementById('todoDone').checked = Boolean(todo.done);
  backdrop.classList.add('open');
  document.getElementById('todoTitle').focus();
}

export function initTodosModal(handler) {
  onSubmit = handler;
  document.getElementById('todoAddBtn').addEventListener('click', () => openTodoModal());
  document.getElementById('todoCancelBtn').addEventListener('click', closeModal);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const data = {
      date: document.getElementById('todoDate').value,
      title: document.getElementById('todoTitle').value.trim(),
      item: document.getElementById('todoItem').value.trim(),
      notes: document.getElementById('todoNotes').value.trim(),
      done: document.getElementById('todoDone').checked ? 1 : 0,
    };
    if (editingId) data.id = editingId;
    errorBox.hidden = true;
    submitButton.disabled = true;
    try {
      await onSubmit(data);
      closeModal();
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
      showToast(error.message, true);
    } finally {
      submitButton.disabled = false;
    }
  });
}
