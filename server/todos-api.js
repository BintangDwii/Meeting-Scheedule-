import {
  createTodo, deleteTodo, getTodo, listTodos, updateTodo,
} from './db.js';
import { HttpError, parseId, readJson, sendJson } from './http.js';

const EDITABLE = new Set(['date', 'title', 'item', 'notes', 'done']);

function normalize(payload, { partial = false } = {}) {
  const data = {};
  for (const field of EDITABLE) {
    if (!(field in payload)) {
      if (!partial) data[field] = field === 'done' ? 0 : '';
      continue;
    }
    const value = payload[field];
    if (field === 'done') {
      data[field] = value === true || value === 1 || value === '1' ? 1 : 0;
      continue;
    }
    if (value !== null && typeof value !== 'string' && typeof value !== 'number') {
      throw new HttpError(400, `Field ${field} tidak valid`);
    }
    data[field] = value == null ? '' : String(value).trim();
  }

  if (!partial || 'date' in payload) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      throw new HttpError(400, 'Tanggal wajib diisi (YYYY-MM-DD)');
    }
  }
  if (!partial || 'title' in payload) {
    if (!data.title) throw new HttpError(400, 'Judul todo wajib diisi');
  }
  return data;
}

async function route(req, res, url) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'api' || segments[1] !== 'todos' || segments.length > 3) {
    return sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
  }

  const id = parseId(segments[2], 'ID todo');

  if (req.method === 'GET' && id === null) {
    return sendJson(res, 200, listTodos());
  }

  if (req.method === 'GET' && id !== null) {
    const todo = getTodo(id);
    if (!todo) return sendJson(res, 404, { error: 'Todo tidak ditemukan' });
    return sendJson(res, 200, todo);
  }

  if (req.method === 'POST' && id === null) {
    const todo = createTodo(normalize(await readJson(req)));
    return sendJson(res, 201, todo);
  }

  if ((req.method === 'PUT' || req.method === 'PATCH') && id !== null) {
    if (!getTodo(id)) return sendJson(res, 404, { error: 'Todo tidak ditemukan' });
    const todo = updateTodo(id, normalize(await readJson(req), { partial: true }));
    return sendJson(res, 200, todo);
  }

  if (req.method === 'DELETE' && id !== null) {
    if (!deleteTodo(id)) return sendJson(res, 404, { error: 'Todo tidak ditemukan' });
    return sendJson(res, 200, { ok: true });
  }

  res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE');
  return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
}

export async function handleTodosApi(req, res, url) {
  try {
    await route(req, res, url);
  } catch (error) {
    if (error instanceof HttpError) {
      return sendJson(res, error.status, { error: error.message });
    }
    throw error;
  }
}
