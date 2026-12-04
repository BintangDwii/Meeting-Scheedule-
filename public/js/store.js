import { meetingsApi } from './api.js';

function compare(a, b) {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id - b.id;
}

export const store = {
  meetings: [],
  archived: [],
  query: '',
  status: '',
  archiveQuery: '',
  sortField: 'date',
  sortDir: 'asc',

  async load() {
    const all = await meetingsApi.list();
    this.meetings = all.filter(meeting => !meeting.archived).sort(compare);
    this.archived = all.filter(meeting => meeting.archived).sort(compare);
  },

  visible() {
    const query = this.query.trim().toLowerCase();
    const field = this.sortField;
    const direction = this.sortDir === 'desc' ? -1 : 1;
    return this.meetings
      .filter(meeting =>
        (!this.status || meeting.status === this.status) &&
        [meeting.agenda, meeting.people, meeting.place, meeting.notes, meeting.date]
          .join(' ').toLowerCase().includes(query)
      )
      .sort((a, b) =>
        String(a[field] ?? '').localeCompare(String(b[field] ?? ''), 'id') * direction || a.id - b.id
      );
  },

  visibleArchived() {
    const query = this.archiveQuery.trim().toLowerCase();
    return this.archived
      .filter(meeting =>
        [meeting.agenda, meeting.people, meeting.place, meeting.notes, meeting.date]
          .join(' ').toLowerCase().includes(query)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id - a.id);
  },

  async create(data) {
    const created = await meetingsApi.create(data);
    this.meetings.push(created);
    this.meetings.sort(compare);
    return created;
  },

  async update(id, patch) {
    const current = this.meetings.find(meeting => meeting.id === id);
    if (current && Object.entries(patch).every(([field, value]) => current[field] === value)) {
      return current;
    }
    const updated = await meetingsApi.update(id, patch);
    const index = this.meetings.findIndex(meeting => meeting.id === id);
    if (index !== -1) this.meetings[index] = updated;
    this.meetings.sort(compare);
    return updated;
  },

  async remove(id) {
    await meetingsApi.remove(id);
    this.meetings = this.meetings.filter(meeting => meeting.id !== id);
  },

  async archive(id) {
    const index = this.meetings.findIndex(meeting => meeting.id === id);
    if (index === -1) return null;
    const updated = await meetingsApi.archive(id);
    this.meetings.splice(index, 1);
    this.archived.push(updated);
    this.archived.sort(compare);
    return updated;
  },

  async unarchive(id) {
    const index = this.archived.findIndex(meeting => meeting.id === id);
    if (index === -1) return null;
    const updated = await meetingsApi.unarchive(id);
    this.archived.splice(index, 1);
    this.meetings.push(updated);
    this.meetings.sort(compare);
    return updated;
  },
};
