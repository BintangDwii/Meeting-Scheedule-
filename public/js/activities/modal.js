const backdrop = document.getElementById('actModalBackdrop');
const form = document.getElementById('actForm');
let onSubmit = async () => {};

function closeModal() {
  backdrop.classList.remove('open');
}

function openModal() {
  form.reset();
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
    const data = {
      date: document.getElementById('actDate').value,
      title: document.getElementById('actTitle').value.trim(),
      description: document.getElementById('actDescription').value.trim(),
    };
    const saved = await onSubmit(data).then(() => true, () => false);
    if (saved) closeModal();
  });
}
