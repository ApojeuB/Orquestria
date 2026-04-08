const crypto = require("crypto");
const { recordAudit } = require("../auditService");
const { sanitizeRoom } = require("../models");
const { applyRoomCommand } = require("../roomCommands");
const { findRoomById, insertRoom, listRooms, updateRoom } = require("../sqliteRepositories");
const { sanitizeRoomName, validateSnapshot } = require("../validators");

async function listVisibleRooms() {
  const rooms = await listRooms();
  return rooms.map((room) => sanitizeRoom(room)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function createRoom(name, ownerUsername) {
  const room = {
    id: crypto.randomUUID().slice(0, 8),
    name: sanitizeRoomName(name),
    owner: ownerUsername,
    members: [ownerUsername],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    gameState: null,
    revision: 0,
    lastEditor: null,
    slots: [],
    commandLog: [],
  };
  await insertRoom(room);
  await recordAudit("room.create", ownerUsername, "room", room.id, { name: room.name });
  return sanitizeRoom(room);
}

async function joinRoom(roomId, username) {
  const room = await findRoomById(roomId);
  if (!room) {
    const error = new Error("Sala nao encontrada.");
    error.statusCode = 404;
    error.code = "room_not_found";
    throw error;
  }
  if (!room.members.includes(username)) {
    room.members.push(username);
    if (room.gameState && !room.slots.some((entry) => entry.username === username)) {
      const assignedIds = new Set(room.slots.map((entry) => entry.playerId));
      const nextPlayer = (room.gameState.game.players || []).find((player) => !assignedIds.has(player.id));
      if (nextPlayer) room.slots.push({ username, playerId: nextPlayer.id, playerName: nextPlayer.name });
    }
    room.updatedAt = new Date().toISOString();
    await updateRoom(room);
    await recordAudit("room.join", username, "room", room.id, { username });
  }
  return sanitizeRoom(room);
}

async function getRoomForMember(roomId, username) {
  const room = await findRoomById(roomId);
  if (!room) {
    const error = new Error("Sala nao encontrada.");
    error.statusCode = 404;
    error.code = "room_not_found";
    throw error;
  }
  if (!room.members.includes(username)) {
    const error = new Error("Entre na sala antes de acessar.");
    error.statusCode = 403;
    error.code = "forbidden";
    throw error;
  }
  return room;
}

async function publishRoomState(roomId, username, state) {
  const room = await getRoomForMember(roomId, username);
  if (room.owner !== username) {
    const error = new Error("Apenas o dono da sala pode publicar ou republicar o estado.");
    error.statusCode = 403;
    error.code = "forbidden";
    throw error;
  }
  validateSnapshot(state);
  room.gameState = state || null;
  room.revision += 1;
  room.updatedAt = new Date().toISOString();
  room.lastEditor = username;
  room.slots = (room.gameState?.game?.players || []).map((player, index) => ({
    username: room.members[index] || null,
    playerId: player.id,
    playerName: player.name,
  }));
  await updateRoom(room);
  await recordAudit("room.state.publish", username, "room", room.id, { revision: room.revision });
  return { room: sanitizeRoom(room), revision: room.revision, state: room.gameState };
}

async function fetchRoomState(roomId, username, sinceRevision) {
  const room = await getRoomForMember(roomId, username);
  return {
    changed: room.revision !== sinceRevision,
    revision: room.revision,
    state: room.revision !== sinceRevision ? room.gameState : null,
    room: sanitizeRoom(room),
  };
}

async function applyRoomAction(roomId, username, baseRevision, command) {
  const room = await getRoomForMember(roomId, username);
  if (!room.gameState) {
    const error = new Error("A sala ainda nao tem um estado inicial publicado.");
    error.statusCode = 409;
    error.code = "state_missing";
    throw error;
  }
  if (!Number.isFinite(baseRevision) || baseRevision !== room.revision) {
    const error = new Error("Seu cliente esta defasado. Ressincronize antes de agir.");
    error.statusCode = 409;
    error.code = "stale_state";
    error.revision = room.revision;
    error.state = room.gameState;
    error.room = sanitizeRoom(room);
    throw error;
  }
  const slot = room.slots.find((entry) => entry.username === username);
  if (!slot) {
    const error = new Error("Voce ainda nao recebeu um slot jogavel nesta sala.");
    error.statusCode = 403;
    error.code = "slot_missing";
    throw error;
  }
  room.gameState = applyRoomCommand(room.gameState, command || {}, slot.playerId);
  room.revision += 1;
  room.updatedAt = new Date().toISOString();
  room.lastEditor = username;
  room.commandLog.push({
    revision: room.revision,
    type: command?.type || "UNKNOWN",
    actor: username,
    createdAt: new Date().toISOString(),
  });
  if (room.commandLog.length > 50) room.commandLog = room.commandLog.slice(-50);
  await updateRoom(room);
  await recordAudit("room.command", username, "room", room.id, { revision: room.revision, commandType: command?.type || "UNKNOWN" });
  return { ok: true, revision: room.revision, state: room.gameState, room: sanitizeRoom(room) };
}

module.exports = {
  listVisibleRooms,
  createRoom,
  joinRoom,
  getRoomForMember,
  publishRoomState,
  fetchRoomState,
  applyRoomAction,
};
