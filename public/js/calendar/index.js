import { store } from '../store.js';
import { todosStore } from '../todos/store.js';
import { dayName, escapeHtml, statusClass, STATUSES, relativeDay } from '../utils.js';

const $ = id => document.getElementById(id);

function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayISO() {
  return toISO(new Date());
}

function shortLabel(iso) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
    .format(new Date(`${iso}T00:00:00`));
}

function periodTitle() {
  if (view === 'week') {
    const date = new Date(`${selected ?? todayISO()}T00:00:00`);
    date.setDate(date.getDate() - date.getDay());
    const end = new Date(date);
    end.setDate(end.getDate() + 6);
    const options = { day: 'numeric', month: 'short' };
    const start = new Intl.DateTimeFormat('id-ID', options).format(date);
    const finish = new Intl.DateTimeFormat('id-ID', { ...options, year: 'numeric' }).format(end);
    return `${start.toUpperCase()} – ${finish.toUpperCase()}`;
  }
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' })
    .format(new Date(year, month, 1)).toUpperCase();
}

function groupedMeetings() {
  const grouped = new Map();
  for (const meeting of store.meetings) {
    if (!grouped.has(meeting.date)) grouped.set(meeting.date, []);
    grouped.get(meeting.date).push(meeting);
  }
  return grouped;
}

function groupedTodos() {
  const grouped = new Map();
  for (const todo of todosStore.todos) {
    if (!grouped.has(todo.date)) grouped.set(todo.date, []);
    grouped.get(todo.date).push(todo);
  }
  return grouped;
}

let year;
let month;
let view = 'month';
let selected = null;
let grid;
let backdrop;
let closeButton;
let title;
let subtitle;
let eventList;
let addLabel;
let countLabel;
let monthLabel;
let weekdays;
let onAdd = () => {};
let onEdit = () => {};
let onDelete = () => {};
let onStatus = () => {};
let onTodoEdit = () => {};
let onTodoDelete = () => {};
let onTodoToggle = () => {};
let lastFocused = null;

function renderGrid(grouped, todoGrouped, today) {
  const start = new Date(year, month, 1).getDay();
  const cells = [];
  for (let index = 0; index < 42; index++) {
    const date = new Date(year, month, index - start + 1);
    const iso = toISO(date);
    const outside = date.getMonth() !== month;
    const items = grouped.get(iso) ?? [];
    const todos = todoGrouped.get(iso) ?? [];
    const chips = [
      ...items.slice(0, 2).map(meeting =>
        `<span class="cal-event ${statusClass(meeting.status)}" title="${escapeHtml(meeting.agenda)}">${escapeHtml(meeting.agenda)}</span>`
      ),
      ...todos.slice(0, 2).map(todo =>
        `<span class="cal-todo ${todo.done ? 'done' : ''}" title="${escapeHtml(todo.title)}">${todo.done ? '✓' : '☑'} ${escapeHtml(todo.title)}</span>`
      ),
    ].join('');
    const hidden = Math.max(0, items.length - 2) + Math.max(0, todos.length - 2);
    const more = hidden ? `<span class="cal-more">+${hidden} lainnya</span>` : '';
    const detail = [items.length ? `${items.length} meeting` : '', todos.length ? `${todos.length} todo` : '']
      .filter(Boolean).join(', ');
    const classes = ['cal-day'];
    if (outside) classes.push('outside');
    if (iso === selected) classes.push('selected');
    if (iso === today) classes.push('today');
    cells.push(`<button type="button" class="${classes.join(' ')}" data-date="${iso}" aria-label="${iso}${detail ? `, ${detail}` : ''}"${iso === today ? ' aria-current="date"' : ''}>
      <span class="cal-day-num">${date.getDate()}</span>
      <span class="cal-day-events">${chips}${more}</span>
    </button>`);
  }
  grid.innerHTML = cells.join('');
}

function renderWeek(grouped, todoGrouped, today) {
  const anchor = new Date(`${selected ?? today}T00:00:00`);
  anchor.setDate(anchor.getDate() - anchor.getDay());
  const days = [];
  for (let index = 0; index < 7; index++) {
    const date = new Date(anchor);
    date.setDate(anchor.getDate() + index);
    const iso = toISO(date);
    const items = grouped.get(iso) ?? [];
    const todos = todoGrouped.get(iso) ?? [];
    const events = [
      ...items.map(meeting =>
        `<button type="button" class="cal-event ${statusClass(meeting.status)}" data-event="${meeting.id}">${escapeHtml(meeting.time)} · ${escapeHtml(meeting.agenda)}</button>`
      ),
      ...todos.map(todo =>
        `<button type="button" class="cal-todo ${todo.done ? 'done' : ''}" data-todo-event="${todo.id}">${todo.done ? '✓' : '☑'} ${escapeHtml(todo.title)}</button>`
      ),
    ].join('') || '<span class="cal-more">Tidak ada jadwal</span>';
    days.push(`<div class="cal-week-day${iso === today ? ' today' : ''}" data-date="${iso}">
      <div class="cal-week-head"><span>${dayName(iso).slice(0, 3)}</span><strong>${date.getDate()}</strong></div>
      <div class="cal-week-events">${events}</div>
    </div>`);
  }
  grid.innerHTML = days.join('');
}

function renderAgenda(grouped, todoGrouped) {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const dates = [...new Set([...grouped.keys(), ...todoGrouped.keys()])]
    .filter(date => date.startsWith(prefix)).sort();
  if (!dates.length) {
    grid.innerHTML = '<p class="empty">Belum ada jadwal bulan ini.</p>';
    return;
  }
  grid.innerHTML = dates.map(date => {
    const rows = [
      ...(grouped.get(date) ?? []).map(meeting => `<button type="button" class="agenda-row" data-date="${date}">
        <span class="agenda-time">${escapeHtml(meeting.time)}</span>
        <span class="agenda-title">${escapeHtml(meeting.agenda)}</span>
        <span class="agenda-status ${statusClass(meeting.status)}">${escapeHtml(meeting.status)}</span>
      </button>`),
      ...(todoGrouped.get(date) ?? []).map(todo => `<button type="button" class="agenda-row agenda-todo" data-date="${date}" data-todo-event="${todo.id}">
        <span class="agenda-time">${todo.done ? '✓' : '☑'}</span>
        <span class="agenda-title">${escapeHtml(todo.title)}</span>
        <span class="agenda-status ${todo.done ? 'status-completed' : 'status-planned'}">Todo</span>
      </button>`),
    ].join('');
    return `<div class="agenda-group">
      <div class="agenda-date">${dayName(date)} · ${shortLabel(date)}${relativeDay(date) ? ` · ${relativeDay(date)}` : ''}</div>
      ${rows}
    </div>`;
  }).join('');
}

function renderSheet(iso, grouped, todoGrouped) {
  const items = grouped.get(iso) ?? [];
  const todos = todoGrouped.get(iso) ?? [];
  const label = shortLabel(iso);
  title.textContent = `${Number(iso.slice(8))} ${dayName(iso)}`;
  subtitle.textContent = relativeDay(iso) ? `${label} · ${relativeDay(iso)}` : label;
  addLabel.textContent = `Tambah pd ${label}`;
  if (!items.length && !todos.length) {
    eventList.innerHTML = '<p class="empty">Belum ada jadwal pada tanggal ini.</p>';
    return;
  }
  const meetingCards = items.map(meeting => {
    const meta = [meeting.time, meeting.people, meeting.place].filter(Boolean).map(escapeHtml).join(' · ');
    const options = STATUSES.map(status =>
      `<option ${meeting.status === status ? 'selected' : ''}>${status}</option>`
    ).join('');
    return `<article class="day-event-card">
      <div class="day-event-head">
        <div class="day-event-title">${escapeHtml(meeting.agenda)}</div>
        <div class="day-event-actions">
          <button type="button" class="icon-btn" data-edit="${meeting.id}" title="Edit meeting" aria-label="Edit meeting">✎</button>
          <button type="button" class="icon-btn" data-delete="${meeting.id}" title="Hapus meeting" aria-label="Hapus meeting">✕</button>
        </div>
      </div>
      <div class="day-event-meta">${meta}</div>
      <select class="day-event-status ${statusClass(meeting.status)}" data-status="${meeting.id}" aria-label="Status meeting">${options}</select>
    </article>`;
  }).join('');
  const todoCards = todos.map(todo => `<article class="day-todo-card ${todo.done ? 'done' : ''}">
    <div class="day-event-head">
      <div class="day-todo-title ${todo.done ? 'done' : ''}">${escapeHtml(todo.title)}</div>
      <div class="day-event-actions">
        <button type="button" class="icon-btn" data-todo-edit="${todo.id}" title="Edit todo" aria-label="Edit todo">✎</button>
        <button type="button" class="icon-btn" data-todo-delete="${todo.id}" title="Hapus todo" aria-label="Hapus todo">✕</button>
      </div>
    </div>
    <div class="day-todo-meta">${[todo.item, todo.notes].filter(Boolean).map(escapeHtml).join(' · ')}</div>
    <label class="day-todo-done"><input type="checkbox" data-todo-toggle="${todo.id}" ${todo.done ? 'checked' : ''}> ${todo.done ? 'Selesai' : 'Tandai selesai'}</label>
  </article>`).join('');
  eventList.innerHTML = meetingCards + todoCards;
}

function refresh() {
  const grouped = groupedMeetings();
  const todoGrouped = groupedTodos();
  const today = todayISO();
  monthLabel.textContent = periodTitle();
  weekdays.hidden = view !== 'month';
  grid.className = view === 'week' ? 'cal-grid week-view' : view === 'agenda' ? 'cal-grid agenda-view' : 'cal-grid';
  if (view === 'week') renderWeek(grouped, todoGrouped, today);
  else if (view === 'agenda') renderAgenda(grouped, todoGrouped);
  else renderGrid(grouped, todoGrouped, today);
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const total = store.meetings.filter(meeting => meeting.date.startsWith(prefix)).length;
  const todoTotal = todosStore.todos.filter(todo => todo.date.startsWith(prefix)).length;
  countLabel.textContent = `${total} meeting bulan ini${todoTotal ? ` · ${todoTotal} todo` : ''}`;
  if (selected && backdrop.classList.contains('open')) renderSheet(selected, grouped, todoGrouped);
}

function selectDate(iso) {
  if (!backdrop.classList.contains('open')) lastFocused = document.activeElement;
  selected = iso;
  const [selectedYear, selectedMonth] = iso.split('-').map(Number);
  year = selectedYear;
  month = selectedMonth - 1;
  backdrop.classList.add('open');
  refresh();
  closeButton.focus();
}

function closeSheet() {
  backdrop.classList.remove('open');
  if (lastFocused?.isConnected) lastFocused.focus();
  lastFocused = null;
}

function shiftPeriod(delta) {
  if (view === 'week') {
    const date = new Date(`${selected ?? todayISO()}T00:00:00`);
    date.setDate(date.getDate() + delta * 7);
    selected = toISO(date);
    year = date.getFullYear();
    month = date.getMonth();
  } else {
    const date = new Date(year, month + delta, 1);
    year = date.getFullYear();
    month = date.getMonth();
  }
  refresh();
}

function goToday() {
  const now = new Date();
  year = now.getFullYear();
  month = now.getMonth();
  selected = todayISO();
  refresh();
}

export async function initCalendar(handlers = {}) {
  onAdd = handlers.onAdd ?? onAdd;
  onEdit = handlers.onEdit ?? onEdit;
  onDelete = handlers.onDelete ?? onDelete;
  onStatus = handlers.onStatus ?? onStatus;
  onTodoEdit = handlers.onTodoEdit ?? onTodoEdit;
  onTodoDelete = handlers.onTodoDelete ?? onTodoDelete;
  onTodoToggle = handlers.onTodoToggle ?? onTodoToggle;
  grid = $('calGrid');
  backdrop = $('daySheetBackdrop');
  closeButton = $('daySheetClose');
  title = $('daySheetTitle');
  subtitle = $('daySheetSub');
  eventList = $('dayEventList');
  addLabel = $('calAddLabel');
  countLabel = $('calCount');
  monthLabel = $('calMonth');
  weekdays = $('calWeekdays');

  const now = new Date();
  year = now.getFullYear();
  month = now.getMonth();
  refresh();

  for (const button of document.querySelectorAll('.cal-view-btn')) {
    button.addEventListener('click', () => {
      view = button.dataset.view;
      for (const other of document.querySelectorAll('.cal-view-btn')) {
        const active = other === button;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', String(active));
      }
      refresh();
    });
  }

  $('calPrev').addEventListener('click', () => shiftPeriod(-1));
  $('calNext').addEventListener('click', () => shiftPeriod(1));
  $('calToday').addEventListener('click', goToday);
  $('calToday').textContent = String(now.getDate());

  grid.addEventListener('click', event => {
    const eventButton = event.target.closest('[data-event]');
    if (eventButton) {
      const meeting = store.meetings.find(item => item.id === Number(eventButton.dataset.event));
      if (meeting) onEdit(meeting);
      return;
    }
    const todoButton = event.target.closest('[data-todo-event]');
    if (todoButton) {
      const todo = todosStore.todos.find(item => item.id === Number(todoButton.dataset.todoEvent));
      if (todo) onTodoEdit(todo);
      return;
    }
    const cell = event.target.closest('.cal-day, .cal-week-day, .agenda-row');
    if (cell?.dataset.date) selectDate(cell.dataset.date);
  });

  eventList.addEventListener('click', event => {
    const edit = event.target.closest('[data-edit]');
    if (edit) {
      const meeting = store.meetings.find(item => item.id === Number(edit.dataset.edit));
      if (meeting) onEdit(meeting);
      return;
    }
    const todoEdit = event.target.closest('[data-todo-edit]');
    if (todoEdit) {
      const todo = todosStore.todos.find(item => item.id === Number(todoEdit.dataset.todoEdit));
      if (todo) onTodoEdit(todo);
      return;
    }
    const todoRemove = event.target.closest('[data-todo-delete]');
    if (todoRemove) {
      onTodoDelete(Number(todoRemove.dataset.todoDelete));
      return;
    }
    const remove = event.target.closest('[data-delete]');
    if (remove) onDelete(Number(remove.dataset.delete));
  });

  eventList.addEventListener('change', event => {
    const toggle = event.target.closest('[data-todo-toggle]');
    if (toggle) {
      onTodoToggle(Number(toggle.dataset.todoToggle), toggle.checked ? 1 : 0);
      return;
    }
    const select = event.target.closest('[data-status]');
    if (select) onStatus(Number(select.dataset.status), select.value);
  });

  closeButton.addEventListener('click', closeSheet);
  backdrop.addEventListener('click', event => {
    if (event.target === backdrop) closeSheet();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !backdrop.classList.contains('open')) return;
    if ($('modalBackdrop').classList.contains('open')) return;
    closeSheet();
  });

  $('calAddBtn').addEventListener('click', () => onAdd(selected ?? todayISO()));

  return { refresh };
}
