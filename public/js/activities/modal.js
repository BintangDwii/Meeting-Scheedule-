import { showToast } from '../toast.js';

const backdrop = document.getElementById('actModalBackdrop');
const form = document.getElementById('actForm');
const errorBox = document.getElementById('actFormError');
const submitButton = form.querySelector('[type="submit"]');
let onSubmit = async () => {};
let lastFocused = null;

function closeModal() {
  backdrop.classList.remove('open');
  if (lastFocused?.isConnected) lastFocused.focus();
  lastFocused = null;
}

function openModal() {
  lastFocused = document.activeElement;
  form.reset();
  errorBox.hidden = true;
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  document.getElementById('actDate').value = localDate.toISOString().slice(0, 10);
  backdrop.classList.add('open');
  document.getElementById('actTitle').focus();
}

export function initActivitiesModal(handler) {
  onSubmit = handler;
  document.getElementById('actAddBtn').addEventListener('click', openModal);
  document.getElementById('actCancelBtn').addEventListener('click', closeModal);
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
      date: document.getElementById('actDate').value,
      title: document.getElementById('actTitle').value.trim(),
      description: document.getElementById('actDescription').value.trim(),
    };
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
