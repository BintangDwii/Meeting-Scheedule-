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
      document.getElementById('tab-meetings').hidden = name !== 'meetings';
      document.getElementById('tab-inventory').hidden = name !== 'inventory';
      document.getElementById('tab-activities').hidden = name !== 'activities';
      closeSidebar();
      onChange(name);
    });
  }
}
