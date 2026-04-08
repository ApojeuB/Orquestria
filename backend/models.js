/**
 * @typedef {{ id:string, username:string, passwordHash:string, passwordSalt:string, createdAt:string, wallet:{sigils:number}, inventory:{boosters:Record<string, number>, relics:string[], cosmetics:string[], titles:string[]}, loadout:{equippedRelic:(string|null)}, stats:{boostersOpened:number} }} UserRecord
 * @typedef {{ id:string, name:string, owner:string, members:string[], createdAt:string, updatedAt:string, snapshot:(object|null), lastEditor:(string|null) }} RoomRecord
 * @typedef {{ id:string, name:string, slot?:string, description?:string, factionId?:string }} SkillRecord
 * @typedef {{ id:string, name:string, type?:string, text?:string }} CardRecord
 * @typedef {{ id:string, name:string, cost:number, rewards:Array<object> }} BoosterRecord
 * @typedef {{ id:string, name:string, rarity?:string, description?:string }} RelicRecord
 */

function ensureUserShape(user) {
  return {
    id: user.id,
    username: user.username,
    passwordHash: user.passwordHash,
    passwordSalt: user.passwordSalt || "",
    createdAt: user.createdAt || new Date().toISOString(),
    wallet: {
      sigils: typeof user.wallet?.sigils === "number" ? user.wallet.sigils : 250,
    },
    inventory: {
      boosters: {
        ember: typeof user.inventory?.boosters?.ember === "number" ? user.inventory.boosters.ember : 1,
        void: typeof user.inventory?.boosters?.void === "number" ? user.inventory.boosters.void : 0,
      },
      relics: Array.isArray(user.inventory?.relics) ? user.inventory.relics : [],
      cosmetics: Array.isArray(user.inventory?.cosmetics) ? user.inventory.cosmetics : [],
      titles: Array.isArray(user.inventory?.titles) ? user.inventory.titles : [],
    },
    loadout: {
      equippedRelic: user.loadout?.equippedRelic || null,
    },
    stats: {
      boostersOpened: typeof user.stats?.boostersOpened === "number" ? user.stats.boostersOpened : 0,
    },
  };
}

function ensureRoomShape(room) {
  return {
    id: room.id,
    name: room.name,
    owner: room.owner,
    members: Array.isArray(room.members) ? room.members : [],
    createdAt: room.createdAt || new Date().toISOString(),
    updatedAt: room.updatedAt || new Date().toISOString(),
    gameState: room.gameState || room.snapshot || null,
    revision: typeof room.revision === "number" ? room.revision : (room.snapshot ? 1 : 0),
    lastEditor: room.lastEditor || null,
    slots: Array.isArray(room.slots) ? room.slots : [],
    commandLog: Array.isArray(room.commandLog) ? room.commandLog : [],
  };
}

function sanitizeUserProfile(user) {
  return {
    username: user.username,
    wallet: user.wallet,
    inventory: user.inventory,
    loadout: user.loadout,
    stats: user.stats,
  };
}

function sanitizeRoom(room) {
  const normalized = ensureRoomShape(room);
  return {
    id: normalized.id,
    name: normalized.name,
    owner: normalized.owner,
    members: normalized.members,
    createdAt: normalized.createdAt,
    updatedAt: normalized.updatedAt,
    hasSnapshot: Boolean(normalized.gameState),
    hasState: Boolean(normalized.gameState),
    revision: normalized.revision,
    lastEditor: normalized.lastEditor || null,
    slots: normalized.slots,
  };
}

module.exports = { ensureUserShape, ensureRoomShape, sanitizeUserProfile, sanitizeRoom };
