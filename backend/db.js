const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3");
const { DATA_DIR } = require("./config");
const { ensureUserShape, ensureRoomShape } = require("./models");
const { readJsonFile } = require("./store");

const DB_FILE = process.env.ORQUESTRIA_DB_FILE || (process.env.VERCEL ? "/tmp/orquestria.sqlite" : path.join(DATA_DIR, "orquestria.sqlite"));

let dbInstance = null;

function openDatabase() {
  if (dbInstance) return dbInstance;
  if (!DB_FILE.startsWith("/tmp")) {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  }
  dbInstance = new sqlite3.Database(DB_FILE);
  return dbInstance;
}

function run(sql, params = []) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(error) {
      if (error) reject(error);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row || null)));
  });
}

function all(sql, params = []) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows || [])));
  });
}

async function initializeDatabase() {
  openDatabase();
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      created_at TEXT NOT NULL,
      profile_json TEXT NOT NULL
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      owner TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      members_json TEXT NOT NULL,
      state_json TEXT,
      slots_json TEXT NOT NULL,
      command_log_json TEXT NOT NULL,
      last_editor TEXT
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      actor TEXT,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
}

async function countRows(table) {
  const row = await get(`SELECT COUNT(*) AS total FROM ${table}`);
  return row?.total || 0;
}

async function migrateLegacyJsonIfNeeded() {
  const usersCount = await countRows("users");
  const roomsCount = await countRows("rooms");
  if (usersCount > 0 || roomsCount > 0) return;

  const usersPath = path.join(DATA_DIR, "users.json");
  const roomsPath = path.join(DATA_DIR, "rooms.json");
  const users = fs.existsSync(usersPath) ? readJsonFile(usersPath).map(ensureUserShape) : [];
  const rooms = fs.existsSync(roomsPath) ? readJsonFile(roomsPath).map(ensureRoomShape) : [];

  for (const user of users) {
    await run(
      "INSERT INTO users (id, username, password_hash, password_salt, created_at, profile_json) VALUES (?, ?, ?, ?, ?, ?)",
      [user.id, user.username, user.passwordHash, user.passwordSalt, user.createdAt, JSON.stringify({
        wallet: user.wallet,
        inventory: user.inventory,
        loadout: user.loadout,
        stats: user.stats,
      })],
    );
  }

  for (const room of rooms) {
    await run(
      "INSERT INTO rooms (id, name, owner, created_at, updated_at, revision, members_json, state_json, slots_json, command_log_json, last_editor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        room.id,
        room.name,
        room.owner,
        room.createdAt,
        room.updatedAt,
        room.revision || 0,
        JSON.stringify(room.members || []),
        room.gameState ? JSON.stringify(room.gameState) : null,
        JSON.stringify(room.slots || []),
        JSON.stringify(room.commandLog || []),
        room.lastEditor || null,
      ],
    );
  }
}

module.exports = {
  DB_FILE,
  initializeDatabase,
  migrateLegacyJsonIfNeeded,
  run,
  get,
  all,
};
