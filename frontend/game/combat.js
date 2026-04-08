export function pickLowestHealthTarget(enemies) {
  if (!enemies.length) return null;
  return [...enemies].sort((a, b) => a.health - b.health)[0];
}

export function computeAttackDamage(attacker, target, computeAttackBonus) {
  const bonus = computeAttackBonus(attacker, target);
  return Math.max(1, attacker.attack + bonus);
}

export function canRetaliate(attacker, target, distanceBetween) {
  return target.health > 0 && target.attack > 0 && distanceBetween(attacker.tileId, target.tileId) <= target.range;
}

export function computeResolvedDamage(rawDamage, defender, computeDefenseReduction) {
  return Math.max(1, rawDamage - computeDefenseReduction(defender));
}
