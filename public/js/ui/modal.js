import { FIELDS } from '../utils.js';
import { showToast } from '../toast.js';

const backdrop = document.getElementById('modalBackdrop');
const form = document.getElementById('meetingForm');
const errorBox = document.getElementById('meetingFormError');
const formTitle = document.getElementById('meetingFormTitle');
const submitButton = form.querySelector('[type="submit"]');
let onSubmit = async () => {};
let lastFocused = null;
let editingId = null;

function closeModal() {
  backdrop.classList.remove('open');
  if (lastFocused?.isConnected) lastFocused.focus();
  lastFocused = null;
}

export function openMeetingModal(prefill = {}) {
  lastFocused = document.activeElement;
  editingId = prefill.id ? Number(prefill.id) : null;
  formTitle.textContent = editingId ? 'Edit Meeting' : 'Tambah Meeting';
  submitButton.textContent = editingId ? 'Simpan Perubahan' : 'Simpan Meeting';
  form.reset();
  errorBox.hidden = true;
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  document.getElementById('date').value = localDate.toISOString().slice(0, 10);
  document.getElementById('time').value = '09:00';
  for (const field of FIELDS) {
    if (prefill[field]) document.getElementById(field).value = prefill[field];
  }
  backdrop.classList.add('open');
  document.getElementById('agenda').focus();
}

export function initModal(handler) {
  onSubmit = handler;
  document.getElementById('addBtn').addEventListener('click', () => openMeetingModal());
  document.getElementById('cancelBtn').addEventListener('click', closeModal);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const data = {};
    for (const field of FIELDS) {
      data[field] = document.getElementById(field).value.trim();
    }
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
