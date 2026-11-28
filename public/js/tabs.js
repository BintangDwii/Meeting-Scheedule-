function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.remove('open');
}

export function initSidebar() {
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
  });
  document.getElementById('sidebarBackdrop').addEventListener('click', closeSidebar);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSidebar();
  });
}

export function initTabs(onChange) {
  const buttons = document.querySelectorAll('.side-link');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const name = button.dataset.tab;
      for (const other of buttons) other.classList.toggle('active', other === button);
      for (const panel of document.querySelectorAll('.tab-panel')) {
        panel.hidden = panel.id !== `tab-${name}`;
      }
      closeSidebar();
      onChange(name);
    });
  }
}
