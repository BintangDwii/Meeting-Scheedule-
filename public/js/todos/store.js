import { todosApi } from '../api.js';

export const todosStore = {
  todos: [],

  async load() {
    this.todos = await todosApi.list();
    this.sort();
  },

  visible(query = '', status = '') {
    const term = query.trim().toLowerCase();
    return this.todos
      .filter(todo =>
        (!status || (status === 'done' ? todo.done : !todo.done)) &&
        (!term || [todo.title, todo.item, todo.notes, todo.date].join(' ').toLowerCase().includes(term))
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  },

  async create(data) {
    const created = await todosApi.create(data);
    this.todos.push(created);
    this.sort();
    return created;
  },

  async update(id, patch) {
    const current = this.todos.find(todo => todo.id === id);
    if (current && Object.entries(patch).every(([field, value]) => current[field] === value)) {
      return current;
    }
    const updated = await todosApi.update(id, patch);
    const index = this.todos.findIndex(todo => todo.id === id);
    if (index !== -1) this.todos[index] = updated;
    this.sort();
    return updated;
  },

  async remove(id) {
    await todosApi.remove(id);
    this.todos = this.todos.filter(todo => todo.id !== id);
  },

  sort() {
    this.todos.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  },
};
