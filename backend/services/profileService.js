const { recordAudit } = require("../auditService");
const { sanitizeUserProfile } = require("../models");
const { findUserByUsername, updateUser } = require("../sqliteRepositories");

async function equipRelic(username, relicId) {
  const user = await findUserByUsername(username);
  if (!user.inventory.relics.includes(relicId)) {
    const error = new Error("Reliquia nao encontrada no inventario.");
    error.statusCode = 400;
    error.code = "relic_missing";
    throw error;
  }
  user.loadout.equippedRelic = relicId;
  await updateUser(user);
  await recordAudit("profile.relic.equip", username, "user", user.id, { relicId });
  return sanitizeUserProfile(user);
}

module.exports = { equipRelic };
