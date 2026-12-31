const TABS = ['meetings', 'archive', 'todo', 'calendar', 'inventory', 'activities', 'dogs'];
const STORAGE_KEY = 'my-workspace-tab';
const SIDEBAR_STORAGE_KEY = 'my-workspace-sidebar';

function readStoredTab() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredTab(name) {
  try {
    localStorage.setItem(STORAGE_KEY, name);
    history.replaceState(null, '', `#${name}`);
  } catch {
    return;
  }
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarBackdrop').classList.remove('open');
  document.getElementById('sidebarToggle').setAttribute('aria-expanded', 'false');
}

function readSidebarState() {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeSidebarState(collapsed) {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? 'hidden' : 'visible');
  } catch {
    return;
  }
}

function applyCollapsed(collapsed) {
  document.body.classList.toggle('sidebar-hidden', collapsed);
  document.getElementById('sidebarToggle').setAttribute('aria-expanded', String(!collapsed));
}

function setCollapsed(collapsed) {
  applyCollapsed(collapsed);
  writeSidebarState(collapsed);
}

function isMobile() {
  return globalThis.matchMedia?.('(max-width:760px)').matches ?? false;
}

export function initSidebar() {
  const toggle = document.getElementById('sidebarToggle');
  applyCollapsed(readSidebarState() === 'hidden');

  toggle.addEventListener('click', () => {
    if (!isMobile() && document.body.classList.contains('sidebar-hidden')) {
      setCollapsed(false);
      return;
    }
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarBackdrop').classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
  });

  document.getElementById('sidebarCollapse').addEventListener('click', () => {
    closeSidebar();
    setCollapsed(true);
  });
  document.getElementById('sidebarBackdrop').addEventListener('click', closeSidebar);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSidebar();
  });
}

export function initTabs(onChange) {
  const buttons = document.querySelectorAll('.side-link');

  function activate(name, persist) {
    for (const button of buttons) {
      const active = button.dataset.tab === name;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    }
    for (const panel of document.querySelectorAll('.tab-panel')) {
      panel.hidden = panel.id !== `tab-${name}`;
    }
    if (persist) writeStoredTab(name);
    onChange(name);
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      activate(button.dataset.tab, true);
      closeSidebar();
    });
  }

  const hash = location.hash.slice(1);
  const stored = readStoredTab();
  const initial = TABS.includes(hash) ? hash : TABS.includes(stored) ? stored : 'meetings';
  activate(initial, false);
}
