const { all, get, run } = require("./db");
const { ensureRoomShape, ensureUserShape } = require("./models");

function mapUserRow(row) {
  if (!row) return null;
  const profile = JSON.parse(row.profile_json);
  return ensureUserShape({
    id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    passwordSalt: row.password_salt,
    createdAt: row.created_at,
    wallet: profile.wallet,
    inventory: profile.inventory,
    loadout: profile.loadout,
    stats: profile.stats,
  });
}

function mapRoomRow(row) {
  if (!row) return null;
  return ensureRoomShape({
    id: row.id,
    name: row.name,
    owner: row.owner,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    revision: row.revision,
    members: JSON.parse(row.members_json || "[]"),
    gameState: row.state_json ? JSON.parse(row.state_json) : null,
    slots: JSON.parse(row.slots_json || "[]"),
    commandLog: JSON.parse(row.command_log_json || "[]"),
    lastEditor: row.last_editor || null,
  });
}

async function insertUser(user) {
  await run(
    "INSERT INTO users (id, username, password_hash, password_salt, created_at, profile_json) VALUES (?, ?, ?, ?, ?, ?)",
    [
      user.id,
      user.username,
      user.passwordHash,
      user.passwordSalt,
      user.createdAt,
      JSON.stringify({
        wallet: user.wallet,
        inventory: user.inventory,
        loadout: user.loadout,
        stats: user.stats,
      }),
    ],
  );
  return user;
}

async function updateUser(user) {
  await run(
    "UPDATE users SET password_hash = ?, password_salt = ?, profile_json = ? WHERE username = ?",
    [
      user.passwordHash,
      user.passwordSalt,
      JSON.stringify({
        wallet: user.wallet,
        inventory: user.inventory,
        loadout: user.loadout,
        stats: user.stats,
      }),
      user.username,
    ],
  );
  return user;
}

async function findUserByUsername(username) {
  const row = await get("SELECT * FROM users WHERE username = ?", [username]);
  return mapUserRow(row);
}

async function listUsers() {
  const rows = await all("SELECT * FROM users ORDER BY created_at ASC");
  return rows.map(mapUserRow);
}

async function insertRoom(room) {
  await run(
    "INSERT INTO rooms (id, name, owner, created_at, updated_at, revision, members_json, state_json, slots_json, command_log_json, last_editor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      room.id,
      room.name,
      room.owner,
      room.createdAt,
      room.updatedAt,
      room.revision,
      JSON.stringify(room.members),
      room.gameState ? JSON.stringify(room.gameState) : null,
      JSON.stringify(room.slots || []),
      JSON.stringify(room.commandLog || []),
      room.lastEditor || null,
    ],
  );
  return room;
}

async function updateRoom(room) {
  await run(
    "UPDATE rooms SET name = ?, owner = ?, updated_at = ?, revision = ?, members_json = ?, state_json = ?, slots_json = ?, command_log_json = ?, last_editor = ? WHERE id = ?",
    [
      room.name,
      room.owner,
      room.updatedAt,
      room.revision,
      JSON.stringify(room.members || []),
      room.gameState ? JSON.stringify(room.gameState) : null,
      JSON.stringify(room.slots || []),
      JSON.stringify(room.commandLog || []),
      room.lastEditor || null,
      room.id,
    ],
  );
  return room;
}

async function findRoomById(id) {
  const row = await get("SELECT * FROM rooms WHERE id = ?", [id]);
  return mapRoomRow(row);
}

async function listRooms() {
  const rows = await all("SELECT * FROM rooms ORDER BY updated_at DESC");
  return rows.map(mapRoomRow);
}

module.exports = {
  insertUser,
  updateUser,
  findUserByUsername,
  listUsers,
  insertRoom,
  updateRoom,
  findRoomById,
  listRooms,
};
