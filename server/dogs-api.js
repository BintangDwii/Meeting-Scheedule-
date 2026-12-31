import {
  DOG_ROOMS, DOG_STATUSES, createDog, deleteDog, getDog, getDogHistory,
  listDogs, updateDog,
} from './db.js';
import { HttpError, parseId, readJson, sendJson } from './http.js';

const EDITABLE = new Set(['name', 'room', 'status', 'status_date', 'notes']);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function normalize(payload, { partial = false } = {}) {
  const data = {};
  for (const field of EDITABLE) {
    if (!(field in payload)) {
      if (!partial) {
        data[field] = field === 'room' ? 'Kamar 1'
          : field === 'status' ? 'Aktif'
          : field === 'status_date' ? today()
          : '';
      }
      continue;
    }
    const value = payload[field];
    if (value !== null && typeof value !== 'string' && typeof value !== 'number') {
      throw new HttpError(400, `Field ${field} tidak valid`);
    }
    data[field] = value == null ? '' : String(value).trim();
  }

  let changeNote = '';
  if ('change_note' in payload) {
    if (payload.change_note !== null && typeof payload.change_note !== 'string') {
      throw new HttpError(400, 'Field change_note tidak valid');
    }
    changeNote = String(payload.change_note ?? '').trim();
  }

  if (!partial || 'name' in payload) {
    if (!data.name) throw new HttpError(400, 'Nama doggy wajib diisi');
  }
  if ('room' in data && !DOG_ROOMS.includes(data.room)) {
    throw new HttpError(400, 'Kamar tidak valid');
  }
  if ('status' in data && !DOG_STATUSES.includes(data.status)) {
    throw new HttpError(400, 'Status tidak valid');
  }
  if (!partial || 'status_date' in payload) {
    if (!DATE_PATTERN.test(data.status_date)) {
      throw new HttpError(400, 'Tanggal status wajib diisi (YYYY-MM-DD)');
    }
  }
  return { data, changeNote };
}

async function route(req, res, url) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'api' || segments[1] !== 'dogs' || segments.length > 4) {
    return sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
  }

  if (segments.length === 3 && segments[2] === 'meta' && req.method === 'GET') {
    return sendJson(res, 200, { rooms: DOG_ROOMS, statuses: DOG_STATUSES });
  }

  const id = parseId(segments[2], 'ID doggy');

  if (req.method === 'GET' && id === null) {
    const filters = {
      room: url.searchParams.get('room') ?? '',
      status: url.searchParams.get('status') ?? '',
      q: (url.searchParams.get('q') ?? '').trim(),
    };
    return sendJson(res, 200, listDogs(filters));
  }

  if (req.method === 'POST' && id === null) {
    const { data, changeNote } = normalize(await readJson(req));
    return sendJson(res, 201, createDog(data, changeNote || 'Data baru'));
  }

  if (segments.length === 4 && segments[3] === 'history') {
    const target = parseId(segments[2], 'ID doggy');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
    }
    if (!getDog(target)) return sendJson(res, 404, { error: 'Doggy tidak ditemukan' });
    return sendJson(res, 200, getDogHistory(target));
  }

  if (req.method === 'GET' && id !== null) {
    const dog = getDog(id);
    if (!dog) return sendJson(res, 404, { error: 'Doggy tidak ditemukan' });
    return sendJson(res, 200, { ...dog, history: getDogHistory(id) });
  }

  if ((req.method === 'PUT' || req.method === 'PATCH') && id !== null) {
    if (!getDog(id)) return sendJson(res, 404, { error: 'Doggy tidak ditemukan' });
    const { data, changeNote } = normalize(await readJson(req), { partial: true });
    return sendJson(res, 200, updateDog(id, data, changeNote));
  }

  if (req.method === 'DELETE' && id !== null) {
    if (!deleteDog(id)) return sendJson(res, 404, { error: 'Doggy tidak ditemukan' });
    return sendJson(res, 200, { ok: true });
  }

  res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE');
  return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
}

export async function handleDogsApi(req, res, url) {
  try {
    await route(req, res, url);
  } catch (error) {
    if (error instanceof HttpError) {
      return sendJson(res, error.status, { error: error.message });
    }
    throw error;
  }
}
