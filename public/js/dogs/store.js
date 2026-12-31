import { dogsApi } from '../api.js';

export const dogsStore = {
  dogs: [],
  rooms: ['Kamar 1', 'Kamar 2', 'Kamar 3', 'Kamar 4'],
  statuses: [
    'Aktif', 'Masuk', 'Diadopsi', 'Mati', 'Pindah Kamar', 'Sakit / Perawatan', 'Keluar / Lepas',
  ],
  sortField: 'name',
  sortDir: 'asc',

  async load() {
    const [dogs, meta] = await Promise.all([dogsApi.list(), dogsApi.meta()]);
    this.dogs = dogs;
    if (meta?.rooms?.length) this.rooms = meta.rooms;
    if (meta?.statuses?.length) this.statuses = meta.statuses;
    this.sort();
  },

  visible(query = '', room = '', status = '') {
    const term = query.trim().toLowerCase();
    const field = this.sortField;
    const direction = this.sortDir === 'desc' ? -1 : 1;
    return this.dogs
      .filter(dog =>
        (!room || dog.room === room)
        && (!status || dog.status === status)
        && (!term || [dog.name, dog.notes, dog.room, dog.status].join(' ').toLowerCase().includes(term))
      )
      .sort((a, b) => {
        if (field === 'name') {
          return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }) * direction
            || this.roomIndex(a.room) - this.roomIndex(b.room)
            || a.id - b.id;
        }
        return String(a[field] ?? '').localeCompare(String(b[field] ?? ''), 'id') * direction
          || a.name.localeCompare(b.name, 'id', { sensitivity: 'base' })
          || a.id - b.id;
      });
  },

  stats() {
    const count = status => this.dogs.filter(dog => dog.status === status).length;
    return {
      total: this.dogs.length,
      aktif: count('Aktif'),
      masuk: count('Masuk'),
      diadopsi: count('Diadopsi'),
      sakit: count('Sakit / Perawatan'),
      mati: count('Mati'),
      lain: this.dogs.filter(dog =>
        ['Pindah Kamar', 'Keluar / Lepas'].includes(dog.status)).length,
    };
  },

  roomCounts() {
    return this.rooms.map(room => ({
      room,
      total: this.dogs.filter(dog => dog.room === room).length,
      aktif: this.dogs.filter(dog => dog.room === room && dog.status === 'Aktif').length,
    }));
  },

  async create(data) {
    const created = await dogsApi.create(data);
    this.dogs.push(created);
    this.sort();
    return created;
  },

  async update(id, patch) {
    const current = this.dogs.find(dog => dog.id === id);
    const editable = Object.entries(patch)
      .filter(([field]) => ['name', 'room', 'status', 'status_date', 'notes'].includes(field));
    if (current && editable.every(([field, value]) => current[field] === value)) {
      return current;
    }
    const updated = await dogsApi.update(id, patch);
    const index = this.dogs.findIndex(dog => dog.id === id);
    if (index !== -1) this.dogs[index] = updated;
    this.sort();
    return updated;
  },

  async remove(id) {
    await dogsApi.remove(id);
    this.dogs = this.dogs.filter(dog => dog.id !== id);
  },

  roomIndex(room) {
    const index = this.rooms.indexOf(room);
    return index === -1 ? this.rooms.length : index;
  },

  sort() {
    this.dogs.sort((a, b) =>
      this.roomIndex(a.room) - this.roomIndex(b.room)
      || a.name.localeCompare(b.name, 'id', { sensitivity: 'base' })
      || a.id - b.id);
  },
};
