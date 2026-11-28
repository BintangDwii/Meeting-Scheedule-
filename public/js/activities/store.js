import { activitiesApi } from '../api.js';

export const activitiesStore = {
  activities: [],
  sortField: 'date',
  sortDir: 'asc',

  async load(month) {
    this.activities = await activitiesApi.list(month);
    this.sort();
  },

  visible(query) {
    const term = query.trim().toLowerCase();
    const field = this.sortField;
    const direction = this.sortDir === 'desc' ? -1 : 1;
    return this.activities
      .filter(activity =>
        !term || [activity.title, activity.description, activity.date].join(' ').toLowerCase().includes(term)
      )
      .sort((a, b) =>
        String(a[field] ?? '').localeCompare(String(b[field] ?? ''), 'id') * direction || a.id - b.id
      );
  },

  async create(data) {
    const created = await activitiesApi.create(data);
    this.activities.push(created);
    this.sort();
    return created;
  },

  async update(id, patch) {
    const current = this.activities.find(activity => activity.id === id);
    if (current && Object.entries(patch).every(([field, value]) => current[field] === value)) {
      return current;
    }
    const updated = await activitiesApi.update(id, patch);
    const index = this.activities.findIndex(activity => activity.id === id);
    if (index !== -1) this.activities[index] = updated;
    this.sort();
    return updated;
  },

  async remove(id) {
    await activitiesApi.remove(id);
    this.activities = this.activities.filter(activity => activity.id !== id);
  },

  sort() {
    this.activities.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  },
};
