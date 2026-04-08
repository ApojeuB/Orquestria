const http = require("http");
const crypto = require("crypto");
const { PORT } = require("./backend/config");
const { BOOSTER_DEFINITIONS, rollBoosterRewards, applyRewards } = require("./backend/boosters");
const { sendJson, serveStatic } = require("./backend/http");
const { ensureUserShape, sanitizeUserProfile, sanitizeRoom } = require("./backend/models");
const { applyRoomCommand } = require("./backend/roomCommands");
const { readUsers, writeUsers, findUser, readRooms, writeRooms } = require("./backend/repositories");
const {
  HttpError,
  createPasswordRecord,
  verifyPassword,
  createSession,
  readSessionToken,
  requireSession,
  setSessionCookie,
  clearSessionCookie,
  destroySession,
  cleanupExpiredSessions,
  applySecurityHeaders,
  isRateLimited,
  readJsonBody,
} = require("./backend/security");
const { ensureDataFiles } = require("./backend/store");
const { normalizeUsername, validateCredentials, sanitizeRoomName, validateSnapshot } = require("./backend/validators");

ensureDataFiles();

const server = http.createServer(async (req, res) => {
  try {
    applySecurityHeaders(res);
    cleanupExpiredSessions();
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    serveStatic(res, url);
  } catch (error) {
    if (error instanceof HttpError) {
      sendJson(res, error.statusCode, { error: error.code, message: error.message });
      return;
    }
    sendJson(res, 500, { error: "internal_error", message: "Falha interna do servidor." });
  }
});

server.listen(PORT, () => {
  console.log(`Orquestria online em http://localhost:${PORT}`);
});

async function handleApi(req, res, url) {
  if (isRateLimited(req, res, url.pathname, sendJson)) return;

  if (req.method === "POST" && url.pathname === "/api/auth/register") {
    const body = await readJsonBody(req);
    const users = readUsers();
    const username = normalizeUsername(body.username);
    const password = String(body.password || "");
    validateCredentials(username, password);
    if (users.some((user) => user.username === username)) {
      sendJson(res, 409, { error: "user_exists", message: "Usuario ja cadastrado." });
      return;
    }
    const passwordRecord = createPasswordRecord(password);
    const user = ensureUserShape({
      id: crypto.randomUUID(),
      username,
      passwordHash: passwordRecord.hash,
      passwordSalt: passwordRecord.salt,
      createdAt: new Date().toISOString(),
    });
    users.push(user);
    writeUsers(users);
    const session = createSession(username);
    setSessionCookie(req, res, session.token);
    sendJson(res, 201, { user: session.user, profile: sanitizeUserProfile(user) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readJsonBody(req);
    const username = normalizeUsername(body.username);
    const password = String(body.password || "");
    const users = readUsers();
    const user = users.find((entry) => entry.username === username);
    const valid = user ? verifyPassword(password, user.passwordSalt, user.passwordHash) : false;
    if (!valid) {
      sendJson(res, 401, { error: "invalid_credentials", message: "Usuario ou senha invalidos." });
      return;
    }
    const session = createSession(username);
    setSessionCookie(req, res, session.token);
    sendJson(res, 200, { user: session.user, profile: sanitizeUserProfile(user) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/logout") {
    const token = readSessionToken(req);
    destroySession(token);
    clearSessionCookie(req, res);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/auth/me") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const user = findUser(session.user.username);
    sendJson(res, 200, { user: session.user, profile: sanitizeUserProfile(user) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/profile/boosters") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const user = findUser(session.user.username);
    sendJson(res, 200, {
      profile: sanitizeUserProfile(user),
      boosters: Object.values(BOOSTER_DEFINITIONS).map((booster) => ({
        id: booster.id,
        name: booster.name,
        cost: booster.cost,
        owned: user.inventory.boosters[booster.id] || 0,
      })),
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/profile/boosters/buy") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    const boosterId = String(body.boosterId || "");
    const booster = BOOSTER_DEFINITIONS[boosterId];
    if (!booster) {
      sendJson(res, 400, { error: "invalid_booster", message: "Booster invalido." });
      return;
    }
    const users = readUsers();
    const user = users.find((entry) => entry.username === session.user.username);
    if (user.wallet.sigils < booster.cost) {
      sendJson(res, 400, { error: "insufficient_sigils", message: "Sigilos insuficientes para comprar." });
      return;
    }
    user.wallet.sigils -= booster.cost;
    user.inventory.boosters[booster.id] = (user.inventory.boosters[booster.id] || 0) + 1;
    writeUsers(users);
    sendJson(res, 200, { profile: sanitizeUserProfile(user) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/profile/boosters/open") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    const boosterId = String(body.boosterId || "");
    const booster = BOOSTER_DEFINITIONS[boosterId];
    if (!booster) {
      sendJson(res, 400, { error: "invalid_booster", message: "Booster invalido." });
      return;
    }
    const users = readUsers();
    const user = users.find((entry) => entry.username === session.user.username);
    if ((user.inventory.boosters[booster.id] || 0) < 1) {
      sendJson(res, 400, { error: "booster_unavailable", message: "Voce nao possui esse booster." });
      return;
    }
    user.inventory.boosters[booster.id] -= 1;
    const rewards = rollBoosterRewards(booster);
    applyRewards(user, rewards);
    user.stats.boostersOpened += 1;
    writeUsers(users);
    sendJson(res, 200, { rewards, profile: sanitizeUserProfile(user) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/profile/relic/equip") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    const relicId = String(body.relicId || "");
    const users = readUsers();
    const user = users.find((entry) => entry.username === session.user.username);
    if (!user.inventory.relics.includes(relicId)) {
      sendJson(res, 400, { error: "relic_missing", message: "Reliquia nao encontrada no inventario." });
      return;
    }
    user.loadout.equippedRelic = relicId;
    writeUsers(users);
    sendJson(res, 200, { profile: sanitizeUserProfile(user) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/rooms") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const rooms = readRooms().map((room) => sanitizeRoom(room)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    sendJson(res, 200, { rooms });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/rooms") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    const rooms = readRooms();
    const room = {
      id: crypto.randomUUID().slice(0, 8),
      name: sanitizeRoomName(body.name),
      owner: session.user.username,
      members: [session.user.username],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      gameState: null,
      revision: 0,
      lastEditor: null,
      slots: [],
      commandLog: [],
    };
    rooms.push(room);
    writeRooms(rooms);
    sendJson(res, 201, { room: sanitizeRoom(room) });
    return;
  }

  if (req.method === "POST" && /^\/api\/rooms\/[^/]+\/join$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const rooms = readRooms();
    const room = rooms.find((entry) => entry.id === roomId);
    if (!room) {
      sendJson(res, 404, { error: "room_not_found", message: "Sala nao encontrada." });
      return;
    }
    if (!room.members.includes(session.user.username)) {
      room.members.push(session.user.username);
      if (room.gameState && !room.slots.some((entry) => entry.username === session.user.username)) {
        const assignedIds = new Set(room.slots.map((entry) => entry.playerId));
        const nextPlayer = (room.gameState.game.players || []).find((player) => !assignedIds.has(player.id));
        if (nextPlayer) {
          room.slots.push({
            username: session.user.username,
            playerId: nextPlayer.id,
            playerName: nextPlayer.name,
          });
        }
      }
      room.updatedAt = new Date().toISOString();
      writeRooms(rooms);
    }
    sendJson(res, 200, { room: sanitizeRoom(room) });
    return;
  }

  if (req.method === "GET" && /^\/api\/rooms\/[^/]+$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const room = readRooms().find((entry) => entry.id === roomId);
    if (!room) {
      sendJson(res, 404, { error: "room_not_found", message: "Sala nao encontrada." });
      return;
    }
    if (!room.members.includes(session.user.username)) {
      sendJson(res, 403, { error: "forbidden", message: "Entre na sala antes de acessar." });
      return;
    }
    sendJson(res, 200, { room: sanitizeRoom(room) });
    return;
  }

  if (req.method === "GET" && /^\/api\/rooms\/[^/]+\/state$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const room = readRooms().find((entry) => entry.id === roomId);
    if (!room) {
      sendJson(res, 404, { error: "room_not_found", message: "Sala nao encontrada." });
      return;
    }
    if (!room.members.includes(session.user.username)) {
      sendJson(res, 403, { error: "forbidden", message: "Entre na sala antes de acessar o estado." });
      return;
    }
    const sinceRevision = Number(url.searchParams.get("sinceRevision") || -1);
    sendJson(res, 200, {
      changed: room.revision !== sinceRevision,
      revision: room.revision,
      state: room.revision !== sinceRevision ? room.gameState : null,
      room: sanitizeRoom(room),
    });
    return;
  }

  if (req.method === "PUT" && /^\/api\/rooms\/[^/]+\/state$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const body = await readJsonBody(req);
    const rooms = readRooms();
    const room = rooms.find((entry) => entry.id === roomId);
    if (!room) {
      sendJson(res, 404, { error: "room_not_found", message: "Sala nao encontrada." });
      return;
    }
    if (!room.members.includes(session.user.username)) {
      sendJson(res, 403, { error: "forbidden", message: "Entre na sala antes de sincronizar." });
      return;
    }
    if (room.owner !== session.user.username) {
      sendJson(res, 403, { error: "forbidden", message: "Apenas o dono da sala pode publicar ou republicar o estado." });
      return;
    }
    validateSnapshot(body.state);
    room.gameState = body.state || null;
    room.revision += 1;
    room.updatedAt = new Date().toISOString();
    room.lastEditor = session.user.username;
    room.slots = (room.gameState?.game?.players || []).map((player, index) => ({
      username: room.members[index] || null,
      playerId: player.id,
      playerName: player.name,
    }));
    writeRooms(rooms);
    sendJson(res, 200, { room: sanitizeRoom(room), revision: room.revision, state: room.gameState });
    return;
  }

  if (req.method === "POST" && /^\/api\/rooms\/[^/]+\/commands$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const body = await readJsonBody(req);
    const rooms = readRooms();
    const room = rooms.find((entry) => entry.id === roomId);
    if (!room) {
      sendJson(res, 404, { error: "room_not_found", message: "Sala nao encontrada." });
      return;
    }
    if (!room.members.includes(session.user.username)) {
      sendJson(res, 403, { error: "forbidden", message: "Entre na sala antes de agir." });
      return;
    }
    if (!room.gameState) {
      sendJson(res, 409, { error: "state_missing", message: "A sala ainda nao tem um estado inicial publicado." });
      return;
    }
    const baseRevision = Number(body.baseRevision);
    if (!Number.isFinite(baseRevision) || baseRevision !== room.revision) {
      sendJson(res, 409, {
        error: "stale_state",
        message: "Seu cliente esta defasado. Ressincronize antes de agir.",
        revision: room.revision,
        state: room.gameState,
        room: sanitizeRoom(room),
      });
      return;
    }
    const slot = room.slots.find((entry) => entry.username === session.user.username);
    if (!slot) {
      sendJson(res, 403, { error: "slot_missing", message: "Voce ainda nao recebeu um slot jogavel nesta sala." });
      return;
    }
    try {
      room.gameState = applyRoomCommand(room.gameState, body.command || {}, slot.playerId);
    } catch (error) {
      const statusCode = error.statusCode || 400;
      sendJson(res, statusCode, { error: error.code || "command_error", message: error.message });
      return;
    }
    room.revision += 1;
    room.updatedAt = new Date().toISOString();
    room.lastEditor = session.user.username;
    room.commandLog.push({
      revision: room.revision,
      type: body.command?.type || "UNKNOWN",
      actor: session.user.username,
      createdAt: new Date().toISOString(),
    });
    if (room.commandLog.length > 50) room.commandLog = room.commandLog.slice(-50);
    writeRooms(rooms);
    sendJson(res, 200, {
      ok: true,
      revision: room.revision,
      state: room.gameState,
      room: sanitizeRoom(room),
    });
    return;
  }

  sendJson(res, 404, { error: "not_found", message: "Rota nao encontrada." });
}

process.on("uncaughtException", (error) => {
  console.error("uncaughtException", error);
});

process.on("unhandledRejection", (error) => {
  console.error("unhandledRejection", error);
});
