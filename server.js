const http = require("http");
const {
  HttpError,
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
const { PORT } = require("./backend/config");
const { initializeDatabase, migrateLegacyJsonIfNeeded } = require("./backend/db");
const { sendJson, serveStatic } = require("./backend/http");
const { logServerEvent } = require("./backend/logger");
const { registerUser, loginUser, getCurrentUserProfile } = require("./backend/services/authService");
const { getBoosterProfile, buyBooster, openBooster } = require("./backend/services/boosterService");
const { equipRelic } = require("./backend/services/profileService");
const {
  listVisibleRooms,
  createRoom,
  joinRoom,
  getRoomForMember,
  publishRoomState,
  fetchRoomState,
  applyRoomAction,
} = require("./backend/services/roomService");

async function bootstrap() {
  await initializeDatabase();
  await migrateLegacyJsonIfNeeded();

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
      if (error instanceof HttpError || error.statusCode) {
        sendJson(res, error.statusCode || 500, { error: error.code || "error", message: error.message });
        return;
      }
      logServerEvent("server.error", { message: error.message });
      sendJson(res, 500, { error: "internal_error", message: "Falha interna do servidor." });
    }
  });

  server.listen(PORT, () => {
    logServerEvent("server.started", { port: PORT });
    console.log(`Orquestria online em http://localhost:${PORT}`);
  });
}

async function handleApi(req, res, url) {
  if (isRateLimited(req, res, url.pathname, sendJson)) return;

  if (req.method === "POST" && url.pathname === "/api/auth/register") {
    const body = await readJsonBody(req);
    const { session, profile } = await registerUser(body.username, body.password);
    setSessionCookie(req, res, session.token);
    sendJson(res, 201, { user: session.user, profile });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readJsonBody(req);
    const { session, profile } = await loginUser(body.username, body.password);
    setSessionCookie(req, res, session.token);
    sendJson(res, 200, { user: session.user, profile });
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
    const profile = await getCurrentUserProfile(session.user.username);
    sendJson(res, 200, { user: session.user, profile });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/profile/boosters") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    sendJson(res, 200, await getBoosterProfile(session.user.username));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/profile/boosters/buy") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    sendJson(res, 200, { profile: await buyBooster(session.user.username, String(body.boosterId || "")) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/profile/boosters/open") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    sendJson(res, 200, await openBooster(session.user.username, String(body.boosterId || "")));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/profile/relic/equip") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    sendJson(res, 200, { profile: await equipRelic(session.user.username, String(body.relicId || "")) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/rooms") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    sendJson(res, 200, { rooms: await listVisibleRooms() });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/rooms") {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const body = await readJsonBody(req);
    sendJson(res, 201, { room: await createRoom(body.name, session.user.username) });
    return;
  }

  if (req.method === "POST" && /^\/api\/rooms\/[^/]+\/join$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    sendJson(res, 200, { room: await joinRoom(roomId, session.user.username) });
    return;
  }

  if (req.method === "GET" && /^\/api\/rooms\/[^/]+$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const room = await getRoomForMember(roomId, session.user.username);
    sendJson(res, 200, { room });
    return;
  }

  if (req.method === "GET" && /^\/api\/rooms\/[^/]+\/state$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const sinceRevision = Number(url.searchParams.get("sinceRevision") || -1);
    sendJson(res, 200, await fetchRoomState(roomId, session.user.username, sinceRevision));
    return;
  }

  if (req.method === "PUT" && /^\/api\/rooms\/[^/]+\/state$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const body = await readJsonBody(req);
    sendJson(res, 200, await publishRoomState(roomId, session.user.username, body.state));
    return;
  }

  if (req.method === "POST" && /^\/api\/rooms\/[^/]+\/commands$/.test(url.pathname)) {
    const session = requireSession(req, res, sendJson);
    if (!session) return;
    const roomId = url.pathname.split("/")[3];
    const body = await readJsonBody(req);
    sendJson(res, 200, await applyRoomAction(roomId, session.user.username, Number(body.baseRevision), body.command || {}));
    return;
  }

  sendJson(res, 404, { error: "not_found", message: "Rota nao encontrada." });
}

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});

process.on("uncaughtException", (error) => {
  console.error("uncaughtException", error);
});

process.on("unhandledRejection", (error) => {
  console.error("unhandledRejection", error);
});
