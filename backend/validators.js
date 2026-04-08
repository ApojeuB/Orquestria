const { USERNAME_PATTERN } = require("./config");
const { HttpError } = require("./security");

const SUPPORTED_STATE_SCHEMA = 1;

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function validateCredentials(username, password) {
  if (!USERNAME_PATTERN.test(username)) {
    throw new HttpError(400, "validation_error", "Usuario deve ter 3-24 chars: letras, numeros ou underscore.");
  }
  if (password.length < 8 || password.length > 72) {
    throw new HttpError(400, "validation_error", "Senha deve ter entre 8 e 72 caracteres.");
  }
}

function sanitizeRoomName(value) {
  const name = String(value || "Sala de Orquestria").trim().replace(/\s+/g, " ");
  if (!name || name.length > 40) {
    throw new HttpError(400, "validation_error", "Nome da sala deve ter entre 1 e 40 caracteres.");
  }
  return name;
}

function validateSnapshot(snapshot) {
  if (snapshot == null) return;
  const raw = JSON.stringify(snapshot);
  if (raw.length > 180_000) {
    throw new HttpError(400, "snapshot_too_large", "Snapshot muito grande para sincronizar.");
  }
  if (typeof snapshot !== "object" || Array.isArray(snapshot)) {
    throw new HttpError(400, "invalid_snapshot", "Snapshot invalido.");
  }
  if ("schema" in snapshot && snapshot.schema !== SUPPORTED_STATE_SCHEMA) {
    throw new HttpError(409, "schema_mismatch", "Snapshot com schema incompativel para o beta atual.");
  }
}

module.exports = {
  SUPPORTED_STATE_SCHEMA,
  normalizeUsername,
  validateCredentials,
  sanitizeRoomName,
  validateSnapshot,
};
