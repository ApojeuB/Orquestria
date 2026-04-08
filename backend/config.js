const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");

module.exports = {
  PORT: process.env.PORT || 3000,
  ROOT,
  DATA_DIR,
  USERS_FILE: path.join(DATA_DIR, "users.json"),
  ROOMS_FILE: path.join(DATA_DIR, "rooms.json"),
  SESSION_TTL_MS: 1000 * 60 * 60 * 24 * 7,
  AUTH_WINDOW_MS: 1000 * 60 * 10,
  AUTH_MAX_ATTEMPTS: 25,
  MAX_BODY_BYTES: 250_000,
  USERNAME_PATTERN: /^[a-z0-9_]{3,24}$/,
};
