export const STATUSES = ['Planned', 'Completed', 'Rescheduled', 'Cancelled'];
export const FIELDS = ['date', 'time', 'agenda', 'people', 'place', 'status', 'notes'];

export function debounce(fn, delay = 180) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function dayName(date) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long' })
    .format(new Date(`${date}T00:00:00`));
}

export function formatDate(date) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(`${date}T00:00:00`));
}

export function statusClass(status) {
  return ({
    Planned: 'status-planned',
    Completed: 'status-completed',
    Rescheduled: 'status-rescheduled',
    Cancelled: 'status-cancelled',
  })[status] ?? '';
}

export function toCsv(rows) {
  const headers = ['Tanggal', 'Hari', 'Jam', 'Agenda Meeting', 'Peserta', 'Lokasi / Link', 'Status', 'Catatan'];
  const lines = [
    headers,
    ...rows.map(m => [m.date, dayName(m.date), m.time, m.agenda, m.people, m.place, m.status, m.notes]),
  ];
  return '\uFEFF' + lines
    .map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
}
