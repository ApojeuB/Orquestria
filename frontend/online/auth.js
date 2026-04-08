export function sanitizeRoomClient(room) {
  return {
    id: room.id,
    name: room.name,
    owner: room.owner,
    members: room.members,
    updatedAt: room.updatedAt || null,
    hasSnapshot: Boolean(room.snapshot || room.hasSnapshot || room.hasState),
    hasState: Boolean(room.snapshot || room.hasSnapshot || room.hasState),
    revision: typeof room.revision === "number" ? room.revision : 0,
    lastEditor: room.lastEditor || null,
    slots: Array.isArray(room.slots) ? room.slots : [],
  };
}
