export function resolveSkillDefinition(player, slot, mageSkillDefinitions) {
  const pool = mageSkillDefinitions[player.factionId]?.[slot] || [];
  return pool.find((skill) => skill.id === player.skills[slot]) || null;
}

export function isPrincipalSkillReady(player, skillDefinition) {
  return Boolean(skillDefinition) && !player.skills.principalUsed;
}
