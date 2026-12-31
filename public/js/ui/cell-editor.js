const LABELS = {
  name: 'Nama Doggy', agenda: 'Agenda Meeting', notes: 'Catatan',
  title: 'Kegiatan', description: 'Keterangan',
  todoTitle: 'Judul Todo', todoNotes: 'Catatan Todo',
};

let element = null;
let textarea = null;
let label = null;
let active = null;

function ensureEditor() {
  if (element) return;
  element = document.createElement('div');
  element.className = 'cell-popover';
  element.hidden = true;
  element.innerHTML = `
    <label></label>
    <textarea></textarea>
    <div class="popover-actions">
      <button type="button" class="btn-light" data-action="cancel">Batal</button>
      <button type="button" class="btn-primary" data-action="save">Simpan</button>
    </div>`;
  document.body.appendChild(element);
  label = element.querySelector('label');
  textarea = element.querySelector('textarea');

  element.addEventListener('click', event => {
    const action = event.target.dataset.action;
    if (action === 'cancel') closeEditor();
    if (action === 'save') save();
  });

  document.addEventListener('click', event => {
    if (!active || element.hidden) return;
    if (element.contains(event.target)) return;
    if (active.anchor === event.target || active.anchor?.contains(event.target)) return;
    closeEditor();
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && active) closeEditor();
  });
}

function position(anchor) {
  const rect = anchor.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12));
  let top = rect.bottom + 8;
  if (top + height > window.innerHeight - 12) {
    top = Math.max(12, rect.top - height - 8);
  }
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
}

function closeEditor() {
  element.hidden = true;
  const anchor = active?.anchor;
  active = null;
  if (anchor?.isConnected) anchor.focus();
}

async function save() {
  if (!active) return;
  const { id, field, onSave } = active;
  const button = element.querySelector('[data-action="save"]');
  button.disabled = true;
  try {
    await onSave(id, field, textarea.value);
  } finally {
    button.disabled = false;
    closeEditor();
  }
}

export function openCellEditor({ id, field, value, anchor, onSave }) {
  ensureEditor();
  active = { id, field, anchor, onSave };
  label.textContent = LABELS[field] ?? field;
  textarea.value = value ?? '';
  element.hidden = false;
  position(anchor);
  textarea.focus();
}
