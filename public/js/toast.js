const DURATION = 3200;
const MAX_VISIBLE = 4;

function stack() {
  return document.getElementById('toastStack');
}

export function showToast(message, options = {}) {
  const settings = typeof options === 'boolean' ? { error: options } : options === null ? {} : options;
  const parent = stack();
  if (!parent) return;

  const toast = document.createElement('div');
  toast.className = `toast${settings.error ? ' error' : ''}`;
  toast.setAttribute('role', settings.error ? 'alert' : 'status');

  const text = document.createElement('span');
  text.textContent = message;
  toast.appendChild(text);

  let timer;
  const dismiss = () => {
    clearTimeout(timer);
    toast.remove();
  };

  if (settings.action?.label) {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'toast-action';
    action.textContent = settings.action.label;
    action.addEventListener('click', async () => {
      dismiss();
      try {
        await settings.action.onClick();
      } catch (error) {
        showToast(error.message, true);
      }
    });
    toast.appendChild(action);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.setAttribute('aria-label', 'Tutup notifikasi');
  close.textContent = '×';
  close.addEventListener('click', dismiss);
  toast.appendChild(close);

  parent.appendChild(toast);
  while (parent.children.length > MAX_VISIBLE) parent.firstElementChild.remove();
  timer = setTimeout(dismiss, settings.duration ?? DURATION);
}
