import { escapeHtml } from '../utils.js';

const backdrop = document.getElementById('invModalBackdrop');
const form = document.getElementById('invForm');
let onSubmit = async () => {};
let submitting = false;

function closeModal() {
  backdrop.classList.remove('open');
}

function openModal() {
  form.reset();
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  document.getElementById('invDate').value = localDate.toISOString().slice(0, 10);
  document.getElementById('invStock').value = '0';
  document.getElementById('invRestock').value = '0';
  document.getElementById('invAm').value = '0';
  document.getElementById('invPm').value = '0';
  backdrop.classList.add('open');
  document.getElementById('invDate').focus();
}

export function initInventoryModal(items, handler) {
  onSubmit = handler;
  document.getElementById('invItem').innerHTML = items
    .map(item => `<option value="${item.id}">${escapeHtml(item.name)}</option>`)
    .join('');
  document.getElementById('invAddBtn').addEventListener('click', openModal);
  document.getElementById('invCancelBtn').addEventListener('click', closeModal);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && backdrop.classList.contains('open')) closeModal();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    const data = {
      date: document.getElementById('invDate').value,
      item_id: Number(document.getElementById('invItem').value),
      stock_kg: Number(document.getElementById('invStock').value),
      restock_kg: Number(document.getElementById('invRestock').value),
      usage_am_kg: Number(document.getElementById('invAm').value),
      usage_pm_kg: Number(document.getElementById('invPm').value),
      note: document.getElementById('invNote').value.trim(),
      alert: document.getElementById('invAlert').checked ? 1 : 0,
    };
    let saved = false;
    try {
      saved = await onSubmit(data).then(() => true, () => false);
    } finally {
      submitting = false;
    }
    if (saved) closeModal();
  });
}
