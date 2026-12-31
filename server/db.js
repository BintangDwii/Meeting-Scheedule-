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

export const DOG_ROOMS = ['Kamar 1', 'Kamar 2', 'Kamar 3', 'Kamar 4'];
export const DOG_STATUSES = [
  'Aktif', 'Masuk', 'Diadopsi', 'Mati', 'Pindah Kamar', 'Sakit / Perawatan', 'Keluar / Lepas',
];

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

  CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    item TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_todos_date ON todos(date);

  CREATE TABLE IF NOT EXISTS dogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    room TEXT NOT NULL CHECK (room IN ('Kamar 1', 'Kamar 2', 'Kamar 3', 'Kamar 4')),
    status TEXT NOT NULL DEFAULT 'Aktif'
      CHECK (status IN ('Aktif', 'Masuk', 'Diadopsi', 'Mati', 'Pindah Kamar', 'Sakit / Perawatan', 'Keluar / Lepas')),
    status_date TEXT NOT NULL DEFAULT (date('now')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_dogs_room_status ON dogs(room, status);

  CREATE TABLE IF NOT EXISTS dog_status_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dog_id INTEGER NOT NULL REFERENCES dogs(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    room TEXT NOT NULL,
    date TEXT NOT NULL DEFAULT (date('now')),
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_dog_status_history_dog ON dog_status_history(dog_id, date, id);

  CREATE TABLE IF NOT EXISTS schema_migrations (
    name TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const meetingColumns = db.prepare('PRAGMA table_info(meetings)').all();
if (!meetingColumns.some(column => column.name === 'archived')) {
  db.exec('ALTER TABLE meetings ADD COLUMN archived INTEGER NOT NULL DEFAULT 0');
}

const supplierMigration = 'supplier-todos-v1';
if (!db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(supplierMigration)) {
  const supplierMeetings = db.prepare(`
    SELECT id, date, agenda, notes, status FROM meetings
    WHERE lower(agenda) LIKE '%supplier%'
  `).all();
  const insertTodo = db.prepare(`
    INSERT INTO todos (date, title, item, notes, done) VALUES (?, ?, ?, ?, ?)
  `);
  const deleteMeeting = db.prepare('DELETE FROM meetings WHERE id = ?');
  db.exec('BEGIN');
  try {
    for (const meeting of supplierMeetings) {
      const title = meeting.agenda.toLowerCase();
      const item = title.includes('daging') ? 'Daging' : title.includes('beras') ? 'Beras' : '';
      insertTodo.run(
        meeting.date, meeting.agenda, item, meeting.notes,
        meeting.status === 'Completed' ? 1 : 0,
      );
      deleteMeeting.run(meeting.id);
    }
    db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(supplierMigration);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const todoSamples = [
  ['2026-11-25', 'Info Supplier Beras', 'Beras', '', 0],
  ['2026-11-27', 'Info Supplier Daging', 'Daging', '', 0],
  ['2026-12-01', 'Info Supplier Beras', 'Beras', '', 0],
  ['2026-12-03', 'Info Supplier Daging', 'Daging', '', 0],
  ['2026-12-09', 'Info Supplier Daging', 'Daging', '', 0],
  ['2026-12-10', 'Info Supplier Beras', 'Beras', '', 0],
  ['2026-12-16', 'Info Supplier Daging', 'Daging', '', 0],
  ['2026-12-18', 'Info Supplier Beras', 'Beras', '', 0],
  ['2026-12-22', 'Info Supplier Daging', 'Daging', '', 0],
  ['2026-12-26', 'Info Supplier Beras', 'Beras', '', 0],
  ['2026-12-28', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-01-03', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-01-04', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-01-09', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-01-12', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-01-15', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-01-20', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-01-21', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-01-27', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-01-29', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-02-03', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-02-06', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-02-09', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-02-14', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-02-15', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-02-21', 'Info Supplier Daging', 'Daging', '', 0],
  ['2027-02-23', 'Info Supplier Beras', 'Beras', '', 0],
  ['2027-02-27', 'Info Supplier Daging', 'Daging', '', 0],
];

const todoSeed = 'supplier-todo-seed-v1';
if (!db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(todoSeed)) {
  const insertTodo = db.prepare(`
    INSERT INTO todos (date, title, item, notes, done)
    SELECT ?, ?, ?, ?, ?
    WHERE NOT EXISTS (
      SELECT 1 FROM todos WHERE date = ? AND item = ?
    )
  `);
  db.exec('BEGIN');
  try {
    for (const [date, title, item, notes, done] of todoSamples) {
      insertTodo.run(date, title, item, notes, done, date, item);
    }
    db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(todoSeed);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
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
      ['2026-12-01', 72, 8, 8],
      ['2026-12-02', 56, 8, 8],
      ['2026-12-03', 40, 8, 8, 0, 'Info Supplier', 1],
      ['2026-12-04', 122, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2026-12-05', 106, 8, 8],
      ['2026-12-06', 90, 8, 8],
      ['2026-12-07', 74, 8, 8],
      ['2026-12-08', 58, 8, 8],
      ['2026-12-09', 42, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2026-12-10', 124, 8, 8, 100, '+100kg -2kg'],
      ['2026-12-11', 108, 8, 8],
      ['2026-12-12', 92, 8, 8],
      ['2026-12-13', 76, 8, 8],
      ['2026-12-14', 60, 8, 8],
      ['2026-12-15', 44, 8, 8],
      ['2026-12-16', 28, 8, 8, 0, 'Info Supplier', 1],
      ['2026-12-17', 110, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2026-12-18', 94, 8, 8],
      ['2026-12-19', 78, 8, 8],
      ['2026-12-20', 62, 8, 8],
      ['2026-12-21', 46, 8, 8],
      ['2026-12-22', 30, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2026-12-23', 112, 8, 8, 100, '+100kg -2kg'],
      ['2026-12-24', 96, 8, 8],
      ['2026-12-25', 80, 8, 8],
      ['2026-12-26', 64, 8, 8],
      ['2026-12-27', 48, 8, 8],
      ['2026-12-28', 32, 8, 8, 0, 'Info Supplier', 1],
      ['2026-12-29', 114, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2026-12-30', 98, 8, 8],
      ['2026-12-31', 82, 8, 8],
      ['2027-01-01', 66, 8, 8],
      ['2027-01-02', 50, 8, 8],
      ['2027-01-03', 34, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2027-01-04', 116, 8, 8, 100, '+100kg -2kg'],
      ['2027-01-05', 100, 8, 8],
      ['2027-01-06', 84, 8, 8],
      ['2027-01-07', 68, 8, 8],
      ['2027-01-08', 52, 8, 8],
      ['2027-01-09', 36, 8, 8, 0, 'Info Supplier', 1],
      ['2027-01-10', 118, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2027-01-11', 102, 8, 8],
      ['2027-01-12', 86, 8, 8],
      ['2027-01-13', 70, 8, 8],
      ['2027-01-14', 54, 8, 8],
      ['2027-01-15', 38, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2027-01-16', 120, 8, 8, 100, '+100kg -2kg'],
      ['2027-01-17', 104, 8, 8],
      ['2027-01-18', 88, 8, 8],
      ['2027-01-19', 72, 8, 8],
      ['2027-01-20', 56, 8, 8],
      ['2027-01-21', 40, 8, 8, 0, 'Info Supplier', 1],
      ['2027-01-22', 122, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2027-01-23', 106, 8, 8],
      ['2027-01-24', 90, 8, 8],
      ['2027-01-25', 74, 8, 8],
      ['2027-01-26', 58, 8, 8],
      ['2027-01-27', 42, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2027-01-28', 124, 8, 8, 100, '+100kg -2kg'],
      ['2027-01-29', 108, 8, 8],
      ['2027-01-30', 92, 8, 8],
      ['2027-01-31', 76, 8, 8],
      ['2027-02-01', 60, 8, 8],
      ['2027-02-02', 44, 8, 8],
      ['2027-02-03', 28, 8, 8, 0, 'Info Supplier', 1],
      ['2027-02-04', 110, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2027-02-05', 94, 8, 8],
      ['2027-02-06', 78, 8, 8],
      ['2027-02-07', 62, 8, 8],
      ['2027-02-08', 46, 8, 8],
      ['2027-02-09', 30, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2027-02-10', 112, 8, 8, 100, '+100kg -2kg'],
      ['2027-02-11', 96, 8, 8],
      ['2027-02-12', 80, 8, 8],
      ['2027-02-13', 64, 8, 8],
      ['2027-02-14', 48, 8, 8],
      ['2027-02-15', 32, 8, 8, 0, 'Info Supplier', 1],
      ['2027-02-16', 114, 8, 8, 100, '+100kg -2kg ke pak wayan'],
      ['2027-02-17', 98, 8, 8],
      ['2027-02-18', 82, 8, 8],
      ['2027-02-19', 66, 8, 8],
      ['2027-02-20', 50, 8, 8],
      ['2027-02-21', 34, 8, 8, 0, 'INFO SUPPLIER', 1],
      ['2027-02-22', 116, 8, 8, 100, '+100kg -2kg'],
      ['2027-02-23', 100, 8, 8],
      ['2027-02-24', 84, 8, 8],
      ['2027-02-25', 68, 8, 8],
      ['2027-02-26', 52, 8, 8],
      ['2027-02-27', 36, 8, 8, 0, 'Info Supplier', 1],
      ['2027-02-28', 118, 8, 8, 100, '+100kg -2kg ke pak wayan'],
    ],
  },
  {
    name: 'Beras',
    entries: [
      ['2026-12-01', 37, 6, 6, 0, 'Info Supplier', 1],
      ['2026-12-02', 125, 6, 6, 100, '+100kg'],
      ['2026-12-03', 113, 6, 6],
      ['2026-12-04', 101, 6, 6],
      ['2026-12-05', 89, 6, 6],
      ['2026-12-06', 77, 6, 6],
      ['2026-12-07', 65, 6, 6],
      ['2026-12-08', 53, 6, 6],
      ['2026-12-09', 41, 6, 6],
      ['2026-12-10', 29, 6, 6, 0, 'Info supplier', 1],
      ['2026-12-11', 117, 6, 6, 0, '+100kg'],
      ['2026-12-12', 105, 6, 6],
      ['2026-12-13', 93, 6, 6],
      ['2026-12-14', 81, 6, 6],
      ['2026-12-15', 69, 6, 6],
      ['2026-12-16', 57, 6, 6],
      ['2026-12-17', 45, 6, 6],
      ['2026-12-18', 33, 6, 6, 0, 'Info Supplier', 1],
      ['2026-12-19', 121, 6, 6, 100, '+100kg'],
      ['2026-12-20', 109, 6, 6],
      ['2026-12-21', 97, 6, 6],
      ['2026-12-22', 85, 6, 6],
      ['2026-12-23', 73, 6, 6],
      ['2026-12-24', 61, 6, 6],
      ['2026-12-25', 49, 6, 6],
      ['2026-12-26', 37, 6, 6, 0, 'Info supplier', 1],
      ['2026-12-27', 125, 6, 6, 100, '+100kg'],
      ['2026-12-28', 113, 6, 6],
      ['2026-12-29', 101, 6, 6],
      ['2026-12-30', 89, 6, 6],
      ['2026-12-31', 77, 6, 6],
      ['2027-01-01', 65, 6, 6],
      ['2027-01-02', 53, 6, 6],
      ['2027-01-03', 41, 6, 6],
      ['2027-01-04', 29, 6, 6, 0, 'Info Supplier', 1],
      ['2027-01-05', 117, 6, 6, 100, '+100kg'],
      ['2027-01-06', 105, 6, 6],
      ['2027-01-07', 93, 6, 6],
      ['2027-01-08', 81, 6, 6],
      ['2027-01-09', 69, 6, 6],
      ['2027-01-10', 57, 6, 6],
      ['2027-01-11', 45, 6, 6],
      ['2027-01-12', 33, 6, 6, 0, 'Info supplier', 1],
      ['2027-01-13', 121, 6, 6, 100, '+100kg'],
      ['2027-01-14', 109, 6, 6],
      ['2027-01-15', 97, 6, 6],
      ['2027-01-16', 85, 6, 6],
      ['2027-01-17', 73, 6, 6],
      ['2027-01-18', 61, 6, 6],
      ['2027-01-19', 49, 6, 6],
      ['2027-01-20', 37, 6, 6, 0, 'Info Supplier', 1],
      ['2027-01-21', 125, 6, 6, 100, '+100kg'],
      ['2027-01-22', 113, 6, 6],
      ['2027-01-23', 101, 6, 6],
      ['2027-01-24', 89, 6, 6],
      ['2027-01-25', 77, 6, 6],
      ['2027-01-26', 65, 6, 6],
      ['2027-01-27', 53, 6, 6],
      ['2027-01-28', 41, 6, 6],
      ['2027-01-29', 29, 6, 6, 0, 'Info supplier', 1],
      ['2027-01-30', 117, 6, 6, 100, '+100kg'],
      ['2027-01-31', 105, 6, 6],
      ['2027-02-01', 93, 6, 6],
      ['2027-02-02', 81, 6, 6],
      ['2027-02-03', 69, 6, 6],
      ['2027-02-04', 57, 6, 6],
      ['2027-02-05', 45, 6, 6],
      ['2027-02-06', 33, 6, 6, 0, 'Info Supplier', 1],
      ['2027-02-07', 121, 6, 6, 100, '+100kg'],
      ['2027-02-08', 109, 6, 6],
      ['2027-02-09', 97, 6, 6],
      ['2027-02-10', 85, 6, 6],
      ['2027-02-11', 73, 6, 6],
      ['2027-02-12', 61, 6, 6],
      ['2027-02-13', 49, 6, 6],
      ['2027-02-14', 37, 6, 6, 0, 'Info supplier', 1],
      ['2027-02-15', 125, 6, 6, 100, '+100kg'],
      ['2027-02-16', 113, 6, 6],
      ['2027-02-17', 101, 6, 6],
      ['2027-02-18', 89, 6, 6],
      ['2027-02-19', 77, 6, 6],
      ['2027-02-20', 65, 6, 6],
      ['2027-02-21', 53, 6, 6],
      ['2027-02-22', 41, 6, 6],
      ['2027-02-23', 29, 6, 6, 0, 'Info Supplier', 1],
      ['2027-02-24', 117, 6, 6, 100, '+100kg'],
      ['2027-02-25', 105, 6, 6],
      ['2027-02-26', 93, 6, 6],
      ['2027-02-27', 81, 6, 6],
      ['2027-02-28', 69, 6, 6],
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

const dogSeeds = [
  ['Kamar 1', ['Mongki', 'cinta', 'Mes', 'Puti', 'Yanto', 'floky', 'buci', 'pangeran']],
  ['Kamar 2', ['Bro', 'kubi', 'bleky', 'pipa', 'putra', 'manto', 'Baron', 'Marcel', 'scro pio', 'moci', 'Sina', 'Rosa', 'Nanda', 'Nita', 'meli', 'nea']],
  ['Kamar 3', ['blue', 'pips', 'nia', 'sandro', 'marco', 'manto', 'Deby', 'virgo', 'marus', 'dragon', 'anjas', 'surti', 'Bumo', 'suby', 'permata', 'putra', 'marcellA', 'anjel', 'sela']],
  ['Kamar 4', ['Bunga', 'Santi', 'mawar', 'Darius', 'kunti', 'mocia', 'zusam']],
];

const dogSeedMigration = 'dogs-seed-v1';
if (!db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(dogSeedMigration)) {
  const insertDog = db.prepare(`
    INSERT INTO dogs (name, room, status, status_date, notes) VALUES (?, ?, 'Aktif', date('now'), '')
  `);
  const insertHistory = db.prepare(`
    INSERT INTO dog_status_history (dog_id, status, room, date, note)
    VALUES (?, 'Aktif', ?, date('now'), 'Data awal')
  `);
  db.exec('BEGIN');
  try {
    for (const [room, names] of dogSeeds) {
      for (const name of names) {
        const id = Number(insertDog.run(name, room).lastInsertRowid);
        insertHistory.run(id, room);
      }
    }
    db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(dogSeedMigration);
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

const TODO_COLUMNS = 'id, date, title, item, notes, done';
const TODO_EDITABLE = ['date', 'title', 'item', 'notes', 'done'];

export function listTodos() {
  return db.prepare(`
    SELECT ${TODO_COLUMNS} FROM todos ORDER BY date ASC, id ASC
  `).all();
}

export function getTodo(id) {
  return db.prepare(`SELECT ${TODO_COLUMNS} FROM todos WHERE id = ?`).get(id);
}

export function createTodo(data) {
  const columns = TODO_EDITABLE;
  const placeholders = columns.map(() => '?').join(', ');
  const result = db.prepare(`
    INSERT INTO todos (${columns.join(', ')}) VALUES (${placeholders})
  `).run(...columns.map(column => data[column]));
  return getTodo(Number(result.lastInsertRowid));
}

export function updateTodo(id, patch) {
  const columns = TODO_EDITABLE.filter(column => column in patch);
  if (columns.length === 0) return getTodo(id);
  const assignments = columns.map(column => `${column} = ?`).join(', ');
  db.prepare(`
    UPDATE todos SET ${assignments}, updated_at = datetime('now') WHERE id = ?
  `).run(...columns.map(column => patch[column]), id);
  return getTodo(id);
}

export function deleteTodo(id) {
  const existing = getTodo(id);
  if (!existing) return null;
  db.prepare('DELETE FROM todos WHERE id = ?').run(id);
  return existing;
}

const DOG_COLUMNS = 'id, name, room, status, status_date, notes';
const DOG_EDITABLE = ['name', 'room', 'status', 'status_date', 'notes'];

function dogCondition(filters) {
  const conditions = [];
  const values = [];
  if (filters.room && DOG_ROOMS.includes(filters.room)) {
    conditions.push('room = ?');
    values.push(filters.room);
  }
  if (filters.status && DOG_STATUSES.includes(filters.status)) {
    conditions.push('status = ?');
    values.push(filters.status);
  }
  if (filters.q) {
    conditions.push('(lower(name) LIKE ? OR lower(notes) LIKE ?)');
    const term = `%${filters.q.toLowerCase()}%`;
    values.push(term, term);
  }
  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

export function listDogs(filters = {}) {
  const { where, values } = dogCondition(filters);
  return db.prepare(`
    SELECT ${DOG_COLUMNS} FROM dogs ${where}
    ORDER BY CASE room
      WHEN 'Kamar 1' THEN 1 WHEN 'Kamar 2' THEN 2
      WHEN 'Kamar 3' THEN 3 WHEN 'Kamar 4' THEN 4 ELSE 5 END,
      lower(name) ASC, id ASC
  `).all(...values);
}

export function getDog(id) {
  return db.prepare(`SELECT ${DOG_COLUMNS} FROM dogs WHERE id = ?`).get(id);
}

export function getDogHistory(dogId) {
  return db.prepare(`
    SELECT id, dog_id, status, room, date, note, created_at
    FROM dog_status_history WHERE dog_id = ? ORDER BY date DESC, id DESC
  `).all(dogId);
}

export function createDog(data, changeNote = '') {
  db.exec('BEGIN');
  try {
    const columns = DOG_EDITABLE;
    const placeholders = columns.map(() => '?').join(', ');
    const result = db.prepare(`
      INSERT INTO dogs (${columns.join(', ')}) VALUES (${placeholders})
    `).run(...columns.map(column => data[column]));
    const id = Number(result.lastInsertRowid);
    db.prepare(`
      INSERT INTO dog_status_history (dog_id, status, room, date, note)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, data.status, data.room, data.status_date, changeNote);
    db.exec('COMMIT');
    return getDog(id);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function updateDog(id, patch, changeNote = '') {
  const current = getDog(id);
  if (!current) return null;
  const columns = DOG_EDITABLE.filter(column => column in patch);
  const statusChanged = 'status' in patch && patch.status !== current.status;
  const roomChanged = 'room' in patch && patch.room !== current.room;
  const logChange = statusChanged || roomChanged;
  const status = 'status' in patch ? patch.status : current.status;
  const room = 'room' in patch ? patch.room : current.room;
  const date = 'status_date' in patch && patch.status_date
    ? patch.status_date
    : db.prepare("SELECT date('now') AS today").get().today;
  if (logChange && !('status_date' in patch)) {
    patch = { ...patch, status_date: date };
    columns.push('status_date');
  }

  db.exec('BEGIN');
  try {
    if (columns.length > 0) {
      const assignments = columns.map(column => `${column} = ?`).join(', ');
      db.prepare(`
        UPDATE dogs SET ${assignments}, updated_at = datetime('now') WHERE id = ?
      `).run(...columns.map(column => patch[column]), id);
    }
    if (logChange) {
      db.prepare(`
        INSERT INTO dog_status_history (dog_id, status, room, date, note)
        VALUES (?, ?, ?, ?, ?)
      `).run(id, status, room, date, changeNote);
    }
    db.exec('COMMIT');
    return getDog(id);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function deleteDog(id) {
  const existing = getDog(id);
  if (!existing) return null;
  db.prepare('DELETE FROM dogs WHERE id = ?').run(id);
  return existing;
}
