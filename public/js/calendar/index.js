import { store } from '../store.js';
import { dayName, escapeHtml, statusClass } from '../utils.js';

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

function monthTitle() {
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

let year;
let month;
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
let onAdd = () => {};
let lastFocused = null;

function renderGrid(grouped, today) {
  const start = new Date(year, month, 1).getDay();
  const cells = [];
  for (let index = 0; index < 42; index++) {
    const date = new Date(year, month, index - start + 1);
    const iso = toISO(date);
    const outside = date.getMonth() !== month;
    const items = grouped.get(iso) ?? [];
    const chips = items.slice(0, 2).map(meeting =>
      `<span class="cal-event ${statusClass(meeting.status)}" title="${escapeHtml(meeting.agenda)}">${escapeHtml(meeting.agenda)}</span>`
    ).join('');
    const more = items.length > 2 ? `<span class="cal-more">+${items.length - 2} lainnya</span>` : '';
    const classes = ['cal-day'];
    if (outside) classes.push('outside');
    if (iso === selected) classes.push('selected');
    if (iso === today) classes.push('today');
    cells.push(`<button type="button" class="${classes.join(' ')}" data-date="${iso}" aria-label="${iso}${items.length ? `, ${items.length} meeting` : ''}">
      <span class="cal-day-num">${date.getDate()}</span>
      <span class="cal-day-events">${chips}${more}</span>
    </button>`);
  }
  grid.innerHTML = cells.join('');
}

function renderSheet(iso, grouped) {
  const items = grouped.get(iso) ?? [];
  const label = shortLabel(iso);
  title.textContent = `${Number(iso.slice(8))} ${dayName(iso)}`;
  subtitle.textContent = label;
  addLabel.textContent = `Tambah pd ${label}`;
  if (!items.length) {
    eventList.innerHTML = '<p class="empty">Belum ada meeting pada tanggal ini.</p>';
    return;
  }
  eventList.innerHTML = items.map(meeting => {
    const meta = [meeting.time, meeting.people, meeting.place].filter(Boolean).map(escapeHtml).join(' · ');
    return `<article class="day-event-card">
      <div class="day-event-title">${escapeHtml(meeting.agenda)}<span class="day-event-status ${statusClass(meeting.status)}">${escapeHtml(meeting.status)}</span></div>
      <div class="day-event-meta">${meta}</div>
    </article>`;
  }).join('');
}

function refresh() {
  const grouped = groupedMeetings();
  monthLabel.textContent = monthTitle();
  renderGrid(grouped, todayISO());
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
  const total = store.meetings.filter(meeting => meeting.date.startsWith(prefix)).length;
  countLabel.textContent = `${total} meeting bulan ini`;
  if (selected && backdrop.classList.contains('open')) renderSheet(selected, grouped);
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

function shiftMonth(delta) {
  const date = new Date(year, month + delta, 1);
  year = date.getFullYear();
  month = date.getMonth();
  refresh();
}

export async function initCalendar(handlers = {}) {
  onAdd = handlers.onAdd ?? onAdd;
  grid = $('calGrid');
  backdrop = $('daySheetBackdrop');
  closeButton = $('daySheetClose');
  title = $('daySheetTitle');
  subtitle = $('daySheetSub');
  eventList = $('dayEventList');
  addLabel = $('calAddLabel');
  countLabel = $('calCount');
  monthLabel = $('calMonth');

  const now = new Date();
  year = now.getFullYear();
  month = now.getMonth();
  refresh();

  $('calPrev').addEventListener('click', () => shiftMonth(-1));
  $('calNext').addEventListener('click', () => shiftMonth(1));
  $('calToday').addEventListener('click', () => selectDate(todayISO()));
  $('calToday').textContent = String(now.getDate());

  grid.addEventListener('click', event => {
    const cell = event.target.closest('.cal-day');
    if (cell) selectDate(cell.dataset.date);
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
