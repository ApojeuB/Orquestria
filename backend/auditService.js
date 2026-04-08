const { all, run } = require("./db");
const { logServerEvent } = require("./logger");

async function recordAudit(action, actor, entityType, entityId, payload = {}) {
  const createdAt = new Date().toISOString();
  await run(
    "INSERT INTO audit_logs (action, actor, entity_type, entity_id, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [action, actor || null, entityType, entityId || null, JSON.stringify(payload), createdAt],
  );
  logServerEvent("audit.recorded", { action, actor: actor || null, entityType, entityId: entityId || null });
}

async function listRecentAudit(limit = 50) {
  const rows = await all("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?", [limit]);
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    actor: row.actor,
    entityType: row.entity_type,
    entityId: row.entity_id,
    payload: JSON.parse(row.payload_json),
    createdAt: row.created_at,
  }));
}

module.exports = { recordAudit, listRecentAudit };
