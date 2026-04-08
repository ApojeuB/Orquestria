const crypto = require("crypto");
const { SESSION_TTL_MS, AUTH_WINDOW_MS, AUTH_MAX_ATTEMPTS, MAX_BODY_BYTES } = require("./config");

const SESSIONS = new Map();
const RATE_LIMITS = new Map();

class HttpError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function createPasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  const candidate = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(candidate, "hex"), Buffer.from(expectedHash, "hex"));
}

function createSession(username) {
  const token = crypto.randomBytes(24).toString("hex");
  const user = { username };
  SESSIONS.set(token, { user, createdAt: Date.now(), expiresAt: Date.now() + SESSION_TTL_MS });
  return { token, user };
}

function readSessionToken(req) {
  const cookie = req.headers.cookie || "";
  const match = cookie.match(/orquestria_session=([^;]+)/);
  return match ? match[1] : null;
}

function requireSession(req, res, sendJson) {
  const token = readSessionToken(req);
  const session = token ? SESSIONS.get(token) : null;
  if (!session || session.expiresAt < Date.now()) {
    if (token) SESSIONS.delete(token);
    sendJson(res, 401, { error: "unauthorized", message: "Faca login para continuar." });
    return null;
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return session;
}

function isSecureRequest(req) {
  return req.headers["x-forwarded-proto"] === "https" || req.socket.encrypted;
}

function setSessionCookie(req, res, token) {
  const secureFlag = isSecureRequest(req) ? "; Secure" : "";
  res.setHeader("Set-Cookie", `orquestria_session=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secureFlag}`);
}

function clearSessionCookie(req, res) {
  const secureFlag = isSecureRequest(req) ? "; Secure" : "";
  res.setHeader("Set-Cookie", `orquestria_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secureFlag}`);
}

function destroySession(token) {
  if (token) SESSIONS.delete(token);
}

function cleanupExpiredSessions() {
  const now = Date.now();
  for (const [token, session] of SESSIONS.entries()) {
    if (session.expiresAt < now) SESSIONS.delete(token);
  }
}

function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
}

function isRateLimited(req, res, pathName, sendJson) {
  const authPath = pathName.startsWith("/api/auth/");
  if (!authPath) return false;
  const key = `${req.socket.remoteAddress}:${pathName}`;
  const now = Date.now();
  const entry = RATE_LIMITS.get(key) || { count: 0, resetAt: now + AUTH_WINDOW_MS };
  if (entry.resetAt < now) {
    entry.count = 0;
    entry.resetAt = now + AUTH_WINDOW_MS;
  }
  entry.count += 1;
  RATE_LIMITS.set(key, entry);
  if (entry.count > AUTH_MAX_ATTEMPTS) {
    sendJson(res, 429, { error: "rate_limited", message: "Muitas tentativas. Tente novamente em alguns minutos." });
    return true;
  }
  return false;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        reject(new HttpError(413, "payload_too_large", "Payload maior do que o permitido."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new HttpError(400, "invalid_json", "JSON invalido."));
      }
    });
    req.on("error", reject);
  }).catch((error) => {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "invalid_request", "Falha ao ler a requisicao.");
  });
}

module.exports = {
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
};
