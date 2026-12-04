import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(rootDir, 'data');
const dbPath = path.join(dataDir, 'meetings.db');

mkdirSync(dataDir, { recursive: true });
const isNewDatabase = !existsSync(dbPath);

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    agenda TEXT NOT NULL,
    people TEXT NOT NULL DEFAULT '',
    place TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Planned'
      CHECK (status IN ('Planned', 'Completed', 'Rescheduled', 'Cancelled')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_meetings_date ON meetings(date, time);

  CREATE TABLE IF NOT EXISTS inventory_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    unit TEXT NOT NULL DEFAULT 'kg',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inventory_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    stock_kg REAL NOT NULL DEFAULT 0,
    usage_am_kg REAL NOT NULL DEFAULT 0,
    usage_pm_kg REAL NOT NULL DEFAULT 0,
    restock_kg REAL NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    alert INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(item_id, date)
  );

  CREATE INDEX IF NOT EXISTS idx_inventory_entries_date ON inventory_entries(date, item_id);

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date);
`);

const meetingColumns = db.prepare('PRAGMA table_info(meetings)').all();
if (!meetingColumns.some(column => column.name === 'archived')) {
  db.exec('ALTER TABLE meetings ADD COLUMN archived INTEGER NOT NULL DEFAULT 0');
}

const samples = [
  {
    date: '2026-11-28', time: '10:00', agenda: 'Evaluasi Operasional',
    people: 'Levi, Bintang, IKY', place: 'Online', status: 'Planned', notes: 'Evaluasi mingguan',
  },
  {
    date: '2026-11-30', time: '14:00', agenda: 'Stock & Inventory',
    people: 'Bintang, Staff', place: 'Shelter', status: 'Planned', notes: 'Cek stok perlengkapan',
  },
  {
    date: '2026-12-02', time: '09:00', agenda: 'Team Discussion',
    people: 'Ops Team', place: 'Online', status: 'Completed', notes: '',
  },
];

if (isNewDatabase) {
  const insert = db.prepare(`
    INSERT INTO meetings (date, time, agenda, people, place, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  db.exec('BEGIN');
  try {
    for (const item of samples) {
      insert.run(
        item.date, item.time, item.agenda,
        item.people, item.place, item.status, item.notes,
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const inventorySamples = [
  {
    name: 'Daging',
    entries: [
      ['2026-11-22', 16, 8, 8],
      ['2026-11-23', 100, 8, 8, 100, '+100kg'],
      ['2026-11-24', 84, 8, 8],
      ['2026-11-25', 68, 8, 8],
      ['2026-11-26', 52, 8, 8],
      ['2026-11-27', 36, 8, 8, 0, 'info supplier', 1],
      ['2026-11-28', 120, 8, 8, 100, '+100kg'],
      ['2026-11-29', 104, 8, 8],
      ['2026-11-30', 88, 8, 8],
    ],
  },
  {
    name: 'Beras',
    entries: [
      ['2026-11-22', 70, 6, 6],
      ['2026-11-23', 58, 6, 6],
      ['2026-11-24', 46, 6, 6],
      ['2026-11-25', 34, 6, 6, 0, 'Info supplier', 1],
      ['2026-11-26', 97, 6, 6, 75, '+75kg'],
      ['2026-11-27', 85, 6, 6],
      ['2026-11-28', 73, 6, 6],
      ['2026-11-29', 61, 6, 6],
      ['2026-11-30', 49, 6, 6],
    ],
  },
];

if (db.prepare('SELECT COUNT(*) AS count FROM inventory_items').get().count === 0) {
  const insertItem = db.prepare('INSERT INTO inventory_items (name, unit, sort_order) VALUES (?, ?, ?)');
  const insertEntry = db.prepare(`
    INSERT INTO inventory_entries
      (item_id, date, stock_kg, usage_am_kg, usage_pm_kg, restock_kg, note, alert)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  db.exec('BEGIN');
  try {
    inventorySamples.forEach((item, index) => {
      const itemId = Number(insertItem.run(item.name, 'kg', index + 1).lastInsertRowid);
      for (const entry of item.entries) {
        const [date, stock, usageAm, usagePm, restock = 0, note = '', alert = 0] = entry;
        insertEntry.run(itemId, date, stock, usageAm, usagePm, restock, note, alert);
      }
    });
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const activitySamples = [
  ['2026-11-23', 'Perbaikan pagar', 'Perbaikan pagar samping aula yang ambruk'],
  ['2026-11-24', 'Pembersihan Pohon tumbang', 'Pembersihan pohon tumbang di shelter karena kena angin badai dan menggilir Jasa tebang pohon'],
  ['2026-11-26', 'Perbaikan Freezer', 'Perbaikan Freezer yang kurang dingin dan memanggil teknisi'],
];

if (db.prepare('SELECT COUNT(*) AS count FROM activities').get().count === 0) {
  const insert = db.prepare('INSERT INTO activities (date, title, description) VALUES (?, ?, ?)');
  db.exec('BEGIN');
  try {
    for (const [date, title, description] of activitySamples) {
      insert.run(date, title, description);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const PUBLIC_COLUMNS = 'id, date, time, agenda, people, place, status, notes, archived';
const EDITABLE_COLUMNS = ['date', 'time', 'agenda', 'people', 'place', 'status', 'notes'];

export function listMeetings() {
  return db.prepare(`
    SELECT ${PUBLIC_COLUMNS} FROM meetings ORDER BY date ASC, time ASC, id ASC
  `).all();
}

export function getMeeting(id) {
  return db.prepare(`SELECT ${PUBLIC_COLUMNS} FROM meetings WHERE id = ?`).get(id);
}

export function createMeeting(data) {
  const columns = EDITABLE_COLUMNS;
  const placeholders = columns.map(() => '?').join(', ');
  const values = columns.map(column => data[column]);
  const result = db.prepare(`
    INSERT INTO meetings (${columns.join(', ')}) VALUES (${placeholders})
  `).run(...values);
  return getMeeting(Number(result.lastInsertRowid));
}

export function updateMeeting(id, patch) {
  const columns = EDITABLE_COLUMNS.filter(column => column in patch);
  if (columns.length === 0) return getMeeting(id);
  const assignments = columns.map(column => `${column} = ?`).join(', ');
  const values = columns.map(column => patch[column]);
  db.prepare(`
    UPDATE meetings SET ${assignments}, updated_at = datetime('now') WHERE id = ?
  `).run(...values, id);
  return getMeeting(id);
}

export function deleteMeeting(id) {
  const existing = getMeeting(id);
  if (!existing) return null;
  db.prepare('DELETE FROM meetings WHERE id = ?').run(id);
  return existing;
}

export function setMeetingArchived(id, archived) {
  const existing = getMeeting(id);
  if (!existing) return null;
  db.prepare(`
    UPDATE meetings SET archived = ?, updated_at = datetime('now') WHERE id = ?
  `).run(archived ? 1 : 0, id);
  return getMeeting(id);
}

const INVENTORY_COLUMNS = `
  e.id, e.item_id, e.date, e.stock_kg, e.usage_am_kg, e.usage_pm_kg,
  e.restock_kg, e.note, e.alert,
  ROUND(e.stock_kg - e.usage_am_kg - e.usage_pm_kg, 3) AS sisa_kg,
  i.name AS item_name, i.unit
`;
const INVENTORY_EDITABLE = [
  'item_id', 'date', 'stock_kg', 'usage_am_kg', 'usage_pm_kg', 'restock_kg', 'note', 'alert',
];

export function listInventoryItems() {
  return db.prepare(`
    SELECT id, name, unit, sort_order FROM inventory_items ORDER BY sort_order, id
  `).all();
}

export function getInventoryItem(id) {
  return db.prepare(`
    SELECT id, name, unit, sort_order FROM inventory_items WHERE id = ?
  `).get(id);
}

export function listInventoryEntries(filters = {}) {
  const conditions = [];
  const values = [];
  if (filters.item_id) {
    conditions.push('e.item_id = ?');
    values.push(filters.item_id);
  }
  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    conditions.push('substr(e.date, 1, 7) = ?');
    values.push(filters.month);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db.prepare(`
    SELECT ${INVENTORY_COLUMNS}
    FROM inventory_entries e
    JOIN inventory_items i ON i.id = e.item_id
    ${where}
    ORDER BY e.date ASC, i.sort_order ASC, e.id ASC
  `).all(...values);
}

export function getInventoryEntry(id) {
  return db.prepare(`
    SELECT ${INVENTORY_COLUMNS}
    FROM inventory_entries e
    JOIN inventory_items i ON i.id = e.item_id
    WHERE e.id = ?
  `).get(id);
}

export function createInventoryEntry(data) {
  const columns = INVENTORY_EDITABLE;
  const placeholders = columns.map(() => '?').join(', ');
  const result = db.prepare(`
    INSERT INTO inventory_entries (${columns.join(', ')}) VALUES (${placeholders})
  `).run(...columns.map(column => data[column]));
  return getInventoryEntry(Number(result.lastInsertRowid));
}

export function upsertInventoryEntry(data) {
  const columns = INVENTORY_EDITABLE;
  const placeholders = columns.map(() => '?').join(', ');
  const assignments = columns
    .filter(column => column !== 'item_id' && column !== 'date')
    .map(column => `${column} = excluded.${column}`)
    .join(', ');
  const row = db.prepare(`
    INSERT INTO inventory_entries (${columns.join(', ')}) VALUES (${placeholders})
    ON CONFLICT(item_id, date) DO UPDATE SET ${assignments}, updated_at = datetime('now')
    RETURNING id
  `).get(...columns.map(column => data[column]));
  return getInventoryEntry(Number(row.id));
}

export function updateInventoryEntry(id, patch) {
  const columns = INVENTORY_EDITABLE.filter(column => column in patch);
  if (columns.length === 0) return getInventoryEntry(id);
  const assignments = columns.map(column => `${column} = ?`).join(', ');
  db.prepare(`
    UPDATE inventory_entries SET ${assignments}, updated_at = datetime('now') WHERE id = ?
  `).run(...columns.map(column => patch[column]), id);
  return getInventoryEntry(id);
}

export function deleteInventoryEntry(id) {
  const existing = getInventoryEntry(id);
  if (!existing) return null;
  db.prepare('DELETE FROM inventory_entries WHERE id = ?').run(id);
  return existing;
}

const ACTIVITY_COLUMNS = 'id, date, title, description';
const ACTIVITY_EDITABLE = ['date', 'title', 'description'];

export function listActivities(month = '') {
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    return db.prepare(`
      SELECT ${ACTIVITY_COLUMNS} FROM activities
      WHERE substr(date, 1, 7) = ? ORDER BY date ASC, id ASC
    `).all(month);
  }
  return db.prepare(`
    SELECT ${ACTIVITY_COLUMNS} FROM activities ORDER BY date ASC, id ASC
  `).all();
}

export function getActivity(id) {
  return db.prepare(`SELECT ${ACTIVITY_COLUMNS} FROM activities WHERE id = ?`).get(id);
}

export function createActivity(data) {
  const columns = ACTIVITY_EDITABLE;
  const placeholders = columns.map(() => '?').join(', ');
  const result = db.prepare(`
    INSERT INTO activities (${columns.join(', ')}) VALUES (${placeholders})
  `).run(...columns.map(column => data[column]));
  return getActivity(Number(result.lastInsertRowid));
}

export function updateActivity(id, patch) {
  const columns = ACTIVITY_EDITABLE.filter(column => column in patch);
  if (columns.length === 0) return getActivity(id);
  const assignments = columns.map(column => `${column} = ?`).join(', ');
  db.prepare(`
    UPDATE activities SET ${assignments}, updated_at = datetime('now') WHERE id = ?
  `).run(...columns.map(column => patch[column]), id);
  return getActivity(id);
}

export function deleteActivity(id) {
  const existing = getActivity(id);
  if (!existing) return null;
  db.prepare('DELETE FROM activities WHERE id = ?').run(id);
  return existing;
}
