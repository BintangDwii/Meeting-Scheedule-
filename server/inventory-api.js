import {
  createInventoryEntry, deleteInventoryEntry, getInventoryEntry, getInventoryItem,
  listInventoryEntries, listInventoryItems, updateInventoryEntry,
} from './db.js';
import { HttpError, parseId, readJson, sendJson } from './http.js';

const NUMERIC_FIELDS = ['stock_kg', 'usage_am_kg', 'usage_pm_kg', 'restock_kg'];
const EDITABLE = new Set(['item_id', 'date', ...NUMERIC_FIELDS, 'note', 'alert']);

function normalizeNumber(value, field) {
  if (value === undefined || value === null || value === '') return 0;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new HttpError(400, `${field} harus berupa angka ≥ 0`);
  }
  return Math.round(number * 1000) / 1000;
}

function normalize(payload, { partial = false } = {}) {
  const data = {};
  for (const field of EDITABLE) {
    if (field === 'date') continue;
    if (!(field in payload)) {
      if (!partial) data[field] = field === 'note' ? '' : 0;
      continue;
    }
    const value = payload[field];
    if (field === 'note') {
      data[field] = value == null ? '' : String(value).trim();
    } else if (field === 'alert') {
      data[field] = value === true || value === 1 || value === '1' ? 1 : 0;
    } else if (field === 'item_id') {
      const id = Number(value);
      if (!Number.isInteger(id) || !getInventoryItem(id)) {
        throw new HttpError(400, 'Item tidak ditemukan');
      }
      data[field] = id;
    } else {
      data[field] = normalizeNumber(value, field);
    }
  }

  if (!partial && !getInventoryItem(data.item_id)) {
    throw new HttpError(400, 'Item tidak ditemukan');
  }
  if (!partial || 'date' in payload) {
    const date = String(payload.date ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new HttpError(400, 'Tanggal wajib diisi (YYYY-MM-DD)');
    }
    data.date = date;
  }
  return data;
}

async function route(req, res, url) {
  const segments = url.pathname.split('/').filter(Boolean);
  if (segments[0] !== 'api' || segments[1] !== 'inventory' || segments.length > 4) {
    return sendJson(res, 404, { error: 'Endpoint tidak ditemukan' });
  }

  const resource = segments[2] ?? '';

  if (resource === 'items' && segments.length === 3 && req.method === 'GET') {
    return sendJson(res, 200, listInventoryItems());
  }

  if (resource === 'entries') {
    const id = parseId(segments[3], 'ID entri');

    if (req.method === 'GET' && id === null) {
      const month = url.searchParams.get('month') ?? '';
      const rawItemId = url.searchParams.get('item_id');
      return sendJson(res, 200, listInventoryEntries({
        month,
        item_id: rawItemId ? Number(rawItemId) : null,
      }));
    }

    if (req.method === 'POST' && id === null) {
      const entry = createInventoryEntry(normalize(await readJson(req)));
      return sendJson(res, 201, entry);
    }

    if ((req.method === 'PUT' || req.method === 'PATCH') && id !== null) {
      if (!getInventoryEntry(id)) {
        return sendJson(res, 404, { error: 'Entri tidak ditemukan' });
      }
      const entry = updateInventoryEntry(id, normalize(await readJson(req), { partial: true }));
      return sendJson(res, 200, entry);
    }

    if (req.method === 'DELETE' && id !== null) {
      if (!deleteInventoryEntry(id)) {
        return sendJson(res, 404, { error: 'Entri tidak ditemukan' });
      }
      return sendJson(res, 200, { ok: true });
    }
  }

  res.setHeader('Allow', 'GET, POST, PUT, PATCH, DELETE');
  return sendJson(res, 405, { error: 'Metode tidak diizinkan' });
}

export async function handleInventoryApi(req, res, url) {
  try {
    await route(req, res, url);
  } catch (error) {
    if (error?.code === 'ERR_SQLITE_ERROR' && error.errcode === 2067) {
      return sendJson(res, 409, { error: 'Entri untuk item dan tanggal ini sudah ada' });
    }
    if (error instanceof HttpError) {
      return sendJson(res, error.status, { error: error.message });
    }
    throw error;
  }
}
