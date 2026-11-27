import { meetingsApi } from './api.js';

function compare(a, b) {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id - b.id;
}

export const store = {
  meetings: [],
  query: '',
  status: '',

  async load() {
    this.meetings = (await meetingsApi.list()).sort(compare);
  },

  visible() {
    const query = this.query.trim().toLowerCase();
    return this.meetings.filter(meeting =>
      (!this.status || meeting.status === this.status) &&
      [meeting.agenda, meeting.people, meeting.place, meeting.notes, meeting.date]
        .join(' ').toLowerCase().includes(query)
    );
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
};
