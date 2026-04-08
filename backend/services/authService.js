const crypto = require("crypto");
const { recordAudit } = require("../auditService");
const { ensureUserShape, sanitizeUserProfile } = require("../models");
const { createPasswordRecord, verifyPassword, createSession } = require("../security");
const { findUserByUsername, insertUser } = require("../sqliteRepositories");
const { normalizeUsername, validateCredentials } = require("../validators");

async function registerUser(rawUsername, rawPassword) {
  const username = normalizeUsername(rawUsername);
  const password = String(rawPassword || "");
  validateCredentials(username, password);
  const existing = await findUserByUsername(username);
  if (existing) {
    const error = new Error("Usuario ja cadastrado.");
    error.statusCode = 409;
    error.code = "user_exists";
    throw error;
  }
  const passwordRecord = createPasswordRecord(password);
  const user = ensureUserShape({
    id: crypto.randomUUID(),
    username,
    passwordHash: passwordRecord.hash,
    passwordSalt: passwordRecord.salt,
    createdAt: new Date().toISOString(),
  });
  await insertUser(user);
  await recordAudit("auth.register", username, "user", user.id, { username });
  const session = createSession(username);
  return { session, profile: sanitizeUserProfile(user) };
}

async function loginUser(rawUsername, rawPassword) {
  const username = normalizeUsername(rawUsername);
  const password = String(rawPassword || "");
  const user = await findUserByUsername(username);
  const valid = user ? verifyPassword(password, user.passwordSalt, user.passwordHash) : false;
  if (!valid) {
    const error = new Error("Usuario ou senha invalidos.");
    error.statusCode = 401;
    error.code = "invalid_credentials";
    throw error;
  }
  await recordAudit("auth.login", username, "user", user.id, { username });
  const session = createSession(username);
  return { session, profile: sanitizeUserProfile(user) };
}

async function getCurrentUserProfile(username) {
  const user = await findUserByUsername(username);
  return user ? sanitizeUserProfile(user) : null;
}

module.exports = { registerUser, loginUser, getCurrentUserProfile };
