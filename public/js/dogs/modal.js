import { showToast } from '../toast.js';
import { dogsApi } from '../api.js';
import { dogsStore } from './store.js';
import { renderHistory } from './render.js';

const $ = id => document.getElementById(id);
const modalBackdrop = $('dogModalBackdrop');
const form = $('dogForm');
const errorBox = $('dogFormError');
const submitButton = $('dogSubmitBtn');
const historyBackdrop = $('dogHistoryBackdrop');
const historyForm = $('dogChangeForm');
const historyError = $('dogHistoryError');
const historySubmit = $('dogChangeSubmitBtn');

let onSubmit = async () => {};
let onHistoryChange = async () => {};
let editingDog = null;
let historyDogId = null;
let lastFocused = null;

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function optionsHtml(values, selected) {
  return values.map(value =>
    `<option value="${value}"${value === selected ? ' selected' : ''}>${value}</option>`
  ).join('');
}

function fillSelects() {
  $('dogRoom').innerHTML = optionsHtml(dogsStore.rooms, dogsStore.rooms[0]);
  $('dogStatus').innerHTML = optionsHtml(dogsStore.statuses, 'Aktif');
  $('dogChangeRoom').innerHTML = optionsHtml(dogsStore.rooms, dogsStore.rooms[0]);
  $('dogChangeStatus').innerHTML = optionsHtml(dogsStore.statuses, 'Aktif');
}

function closeModal() {
  modalBackdrop.classList.remove('open');
  editingDog = null;
  if (lastFocused?.isConnected) lastFocused.focus();
  lastFocused = null;
}

export function openDogModal(dog = null) {
  lastFocused = document.activeElement;
  editingDog = dog;
  form.reset();
  fillSelects();
  errorBox.hidden = true;
  $('dogFormTitle').textContent = dog ? `Edit ${dog.name}` : 'Tambah Doggy';
  submitButton.textContent = dog ? 'Simpan Perubahan' : 'Simpan Doggy';
  $('dogName').value = dog?.name ?? '';
  $('dogRoom').value = dog?.room ?? dogsStore.rooms[0];
  $('dogStatus').value = dog?.status ?? 'Aktif';
  $('dogStatusDate').value = dog?.status_date ?? today();
  $('dogNotes').value = dog?.notes ?? '';
  modalBackdrop.classList.add('open');
  $('dogName').focus();
}

function closeHistory() {
  historyBackdrop.classList.remove('open');
  historyDogId = null;
  if (lastFocused?.isConnected) lastFocused.focus();
  lastFocused = null;
}

async function loadHistory(id, focus = false) {
  const [dog, history] = await Promise.all([dogsApi.get(id), dogsApi.history(id)]);
  historyDogId = id;
  renderHistory(dog, history);
  historyForm.reset();
  $('dogChangeDate').value = today();
  $('dogChangeStatus').value = dog.status;
  $('dogChangeRoom').value = dog.room;
  historyError.hidden = true;
  if (focus) {
    lastFocused = document.activeElement;
    historyBackdrop.classList.add('open');
    $('dogHistoryClose').focus();
  }
}

export async function openDogHistory(id) {
  try {
    await loadHistory(id, true);
  } catch (error) {
    showToast(error.message, true);
  }
}

export function initDogsModal(handlers) {
  onSubmit = handlers.onSubmit;
  onHistoryChange = handlers.onHistoryChange;
  fillSelects();

  $('dogAddBtn').addEventListener('click', () => openDogModal());
  $('dogCancelBtn').addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', event => {
    if (event.target === modalBackdrop) closeModal();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const data = {
      name: $('dogName').value.trim(),
      room: $('dogRoom').value,
      status: $('dogStatus').value,
      status_date: $('dogStatusDate').value,
      notes: $('dogNotes').value.trim(),
      change_note: $('dogChangeNote').value.trim(),
    };
    if (editingDog) data.id = editingDog.id;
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

  $('dogHistoryClose').addEventListener('click', closeHistory);
  $('dogHistoryFootClose').addEventListener('click', closeHistory);
  historyBackdrop.addEventListener('click', event => {
    if (event.target === historyBackdrop) closeHistory();
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (historyBackdrop.classList.contains('open')) closeHistory();
    else if (modalBackdrop.classList.contains('open')) closeModal();
  });

  historyForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!historyDogId || historySubmit.disabled) return;
    const patch = {
      status: $('dogChangeStatus').value,
      room: $('dogChangeRoom').value,
      status_date: $('dogChangeDate').value,
      change_note: $('dogChangeDesc').value.trim(),
    };
    historyError.hidden = true;
    historySubmit.disabled = true;
    try {
      await onHistoryChange(historyDogId, patch);
      await loadHistory(historyDogId);
      showToast('Perubahan status tercatat');
    } catch (error) {
      historyError.textContent = error.message;
      historyError.hidden = false;
      showToast(error.message, true);
    } finally {
      historySubmit.disabled = false;
    }
  });
}
