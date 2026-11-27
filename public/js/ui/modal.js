import { FIELDS } from '../utils.js';

const backdrop = document.getElementById('modalBackdrop');
const form = document.getElementById('meetingForm');
let onSubmit = async () => {};

function closeModal() {
  backdrop.classList.remove('open');
}

function openModal() {
  form.reset();
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  document.getElementById('date').value = localDate.toISOString().slice(0, 10);
  document.getElementById('time').value = '09:00';
  backdrop.classList.add('open');
  document.getElementById('agenda').focus();
}

export function initModal(handler) {
  onSubmit = handler;
  document.getElementById('addBtn').addEventListener('click', openModal);
  document.getElementById('cancelBtn').addEventListener('click', closeModal);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = {};
    for (const field of FIELDS) {
      data[field] = document.getElementById(field).value.trim();
    }
    const saved = await onSubmit(data).then(() => true, () => false);
    if (saved) closeModal();
  });
}
