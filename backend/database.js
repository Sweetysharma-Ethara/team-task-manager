const initSqlJs = require('sql.js');
const fs   = require('fs');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'taskmanager.db');
let db;

function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function startAutosave(ms = 30000) {
  setInterval(saveDb, ms);
  process.on('exit',   saveDb);
  process.on('SIGINT',  () => { saveDb(); process.exit(0); });
  process.on('SIGTERM', () => { saveDb(); process.exit(0); });
}

const SCHEMA = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS project_members (
    project_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    PRIMARY KEY (project_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    due_date TEXT,
    priority TEXT DEFAULT 'medium',
    status TEXT DEFAULT 'todo',
    assigned_to INTEGER,
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
`;

async function initDb() {
  const SQL = await initSqlJs();
  db = fs.existsSync(DB_PATH)
    ? new SQL.Database(fs.readFileSync(DB_PATH))
    : new SQL.Database();
  db.run(SCHEMA);
  saveDb();
  startAutosave();
  return db;
}

let txDepth = 0;
const dbw = {
  run(sql, ...params) {
    db.run(sql, params.flat());
    const s = db.prepare('SELECT last_insert_rowid() as id');
    s.step(); const id = s.getAsObject().id ?? null; s.free();
    if (txDepth === 0) saveDb();
    return { lastInsertRowid: id, changes: db.getRowsModified() };
  },
  get(sql, ...params) {
    const s = db.prepare(sql); s.bind(params.flat());
    if (s.step()) { const r = s.getAsObject(); s.free(); return r; }
    s.free(); return undefined;
  },
  all(sql, ...params) {
    const s = db.prepare(sql); s.bind(params.flat());
    const rows = []; while (s.step()) rows.push(s.getAsObject());
    s.free(); return rows;
  },
  exec(sql) { db.run(sql); if (txDepth === 0) saveDb(); },
  transaction(fn) {
    return (...args) => {
      if (txDepth === 0) db.run('BEGIN');
      txDepth++;
      try {
        const r = fn(...args); txDepth--;
        if (txDepth === 0) { db.run('COMMIT'); saveDb(); }
        return r;
      } catch (e) {
        txDepth--;
        if (txDepth === 0) { try { db.run('ROLLBACK'); } catch {} }
        throw e;
      }
    };
  },
  prepare(sql) {
    return { run: (...p) => dbw.run(sql,...p), get: (...p) => dbw.get(sql,...p), all: (...p) => dbw.all(sql,...p) };
  }
};

module.exports = { initDb, db: dbw };
