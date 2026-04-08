const { BOOSTER_DEFINITIONS, applyRewards, rollBoosterRewards } = require("../boosters");
const { recordAudit } = require("../auditService");
const { sanitizeUserProfile } = require("../models");
const { findUserByUsername, updateUser } = require("../sqliteRepositories");

async function getBoosterProfile(username) {
  const user = await findUserByUsername(username);
  return {
    profile: sanitizeUserProfile(user),
    boosters: Object.values(BOOSTER_DEFINITIONS).map((booster) => ({
      id: booster.id,
      name: booster.name,
      cost: booster.cost,
      owned: user.inventory.boosters[booster.id] || 0,
    })),
  };
}

async function buyBooster(username, boosterId) {
  const booster = BOOSTER_DEFINITIONS[boosterId];
  if (!booster) {
    const error = new Error("Booster invalido.");
    error.statusCode = 400;
    error.code = "invalid_booster";
    throw error;
  }
  const user = await findUserByUsername(username);
  if (user.wallet.sigils < booster.cost) {
    const error = new Error("Sigilos insuficientes para comprar.");
    error.statusCode = 400;
    error.code = "insufficient_sigils";
    throw error;
  }
  user.wallet.sigils -= booster.cost;
  user.inventory.boosters[booster.id] = (user.inventory.boosters[booster.id] || 0) + 1;
  await updateUser(user);
  await recordAudit("booster.buy", username, "user", user.id, { boosterId, cost: booster.cost });
  return sanitizeUserProfile(user);
}

async function openBooster(username, boosterId) {
  const booster = BOOSTER_DEFINITIONS[boosterId];
  if (!booster) {
    const error = new Error("Booster invalido.");
    error.statusCode = 400;
    error.code = "invalid_booster";
    throw error;
  }
  const user = await findUserByUsername(username);
  if ((user.inventory.boosters[booster.id] || 0) < 1) {
    const error = new Error("Voce nao possui esse booster.");
    error.statusCode = 400;
    error.code = "booster_unavailable";
    throw error;
  }
  user.inventory.boosters[booster.id] -= 1;
  const rewards = rollBoosterRewards(booster);
  applyRewards(user, rewards);
  user.stats.boostersOpened += 1;
  await updateUser(user);
  await recordAudit("booster.open", username, "user", user.id, { boosterId, rewards });
  return { rewards, profile: sanitizeUserProfile(user) };
}

module.exports = { getBoosterProfile, buyBooster, openBooster };
