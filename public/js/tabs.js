export function initTabs(onChange) {
  const buttons = document.querySelectorAll('.tab');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const name = button.dataset.tab;
      for (const other of buttons) other.classList.toggle('active', other === button);
      document.getElementById('tab-meetings').hidden = name !== 'meetings';
      document.getElementById('tab-inventory').hidden = name !== 'inventory';
      onChange(name);
    });
  }
}
