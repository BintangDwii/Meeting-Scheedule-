import {
  createMeeting, deleteMeeting, getMeeting, listMeetings, setMeetingArchived, updateMeeting,
} from './db.js';
import { HttpError, parseId, readJson, sendJson } from './http.js';

const STATUSES = new Set(['Planned', 'Completed', 'Rescheduled', 'Cancelled']);
const EDITABLE = new Set(['date', 'time', 'agenda', 'people', 'place', 'status', 'notes']);

function normalize(payload, { partial = false } = {}) {
  const data = {};
  for (const field of EDITABLE) {
    if (!(field in payload)) {
      if (!partial) data[field] = field === 'status' ? 'Planned' : '';
      continue;
    }
    const value = payload[field];
    if (value !== null && typeof value !== 'string' && typeof value !== 'number') {
      throw new HttpError(400, `Field ${field} tidak valid`);
    }
    data[field] = value == null ? '' : String(value).trim();
  }

  if (!partial || 'status' in payload) {
    if (!STATUSES.has(data.status)) throw new HttpError(400, 'Status tidak dikenal');
  }
  if (!partial || 'date' in payload) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) {
      throw new HttpError(400, 'Tanggal wajib diisi (YYYY-MM-DD)');
    }
  }
  if (!partial || 'time' in payload) {
    if (!/^\d{2}:\d{2}$/.test(data.time)) {
      throw new HttpError(400, 'Jam wajib diisi (HH:MM)');
    }
  }
  if (!partial || 'agenda' in payload) {
    if (!data.agenda) throw new HttpError(400, 'Agenda wajib diisi');
  }
  return data;
}

async function route(req, res, url) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'api' || segments[1] !== 'meetings' || segments.length > 4) {
    return sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
  }

  const id = parseId(segments[2], 'ID meeting');
  const method = req.method;

  if (segments[3] !== undefined) {
    if (segments[3] !== 'archive' && segments[3] !== 'unarchive') {
      return sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
    }
    if (method !== 'POST') return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
    const meeting = setMeetingArchived(id, segments[3] === 'archive');
    if (!meeting) return sendJson(res, 404, { error: 'Meeting tidak ditemukan' });
    return sendJson(res, 200, meeting);
  }

  if (method === 'GET') {
    if (id === null) return sendJson(res, 200, listMeetings());
    const meeting = getMeeting(id);
    if (!meeting) return sendJson(res, 404, { error: 'Meeting tidak ditemukan' });
    return sendJson(res, 200, meeting);
  }

  if (method === 'POST') {
    if (id !== null) return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
    const meeting = createMeeting(normalize(await readJson(req)));
    return sendJson(res, 201, meeting);
  }

  if (method === 'PUT' || method === 'PATCH') {
    if (id === null) return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
    if (!getMeeting(id)) return sendJson(res, 404, { error: 'Meeting tidak ditemukan' });
    const meeting = updateMeeting(id, normalize(await readJson(req), { partial: true }));
    return sendJson(res, 200, meeting);
  }

  if (method === 'DELETE') {
    if (id === null) return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
    if (!deleteMeeting(id)) return sendJson(res, 404, { error: 'Meeting tidak ditemukan' });
    return sendJson(res, 200, { ok: true });
  }

  res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE');
  return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
}

export async function handleMeetingsApi(req, res, url) {
  try {
    await route(req, res, url);
  } catch (error) {
    if (error instanceof HttpError) {
      return sendJson(res, error.status, { error: error.message });
    }
    throw error;
  }
}
