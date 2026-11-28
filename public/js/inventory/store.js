import { inventoryApi } from '../api.js';

export const inventoryStore = {
  items: [],
  entries: [],

  async load(month) {
    const [items, entries] = await Promise.all([
      inventoryApi.items(),
      inventoryApi.list({ month }),
    ]);
    this.items = items;
    this.entries = entries;
    this.sort();
  },

  visible(query, itemId) {
    const term = query.trim().toLowerCase();
    return this.entries.filter(entry =>
      (!itemId || entry.item_id === Number(itemId)) &&
      (!term || [entry.note, entry.item_name, entry.date].join(' ').toLowerCase().includes(term))
    );
  },

  async create(data) {
    const saved = await inventoryApi.create(data);
    const index = this.entries.findIndex(entry =>
      entry.item_id === saved.item_id && entry.date === saved.date
    );
    if (index === -1) this.entries.push(saved);
    else this.entries[index] = saved;
    this.sort();
    return saved;
  },

  async update(id, patch) {
    const current = this.entries.find(entry => entry.id === id);
    if (current && Object.entries(patch).every(([field, value]) => current[field] === value)) {
      return current;
    }
    const updated = await inventoryApi.update(id, patch);
    const index = this.entries.findIndex(entry => entry.id === id);
    if (index !== -1) this.entries[index] = updated;
    this.sort();
    return updated;
  },

  async remove(id) {
    await inventoryApi.remove(id);
    this.entries = this.entries.filter(entry => entry.id !== id);
  },

  sort() {
    this.entries.sort((a, b) =>
      a.date.localeCompare(b.date) || a.item_id - b.item_id || a.id - b.id
    );
  },
};
