function computeCaptureIncome({ resourcesPerTurn, cycle, factionId, territories }) {
  let bonus = territories.length;
  if (cycle === "day" && territories.some((tile) => tile.terrain === "center")) bonus += 1;
  if (cycle === "day") {
    territories.forEach((tile) => {
      if (tile.terrain === "sanctuary") bonus += 1;
      if (tile.awakenedBy) bonus += 1;
    });
  }
  if (cycle === "night") {
    territories.forEach((tile) => {
      if (tile.terrain === "ossuary" && factionId === "necro") bonus += 1;
    });
  }
  return resourcesPerTurn + bonus;
}

function advanceTurn({ turnCursor, activePlayers }) {
  const nextCursor = turnCursor + 1 >= activePlayers ? 0 : turnCursor + 1;
  const wrapped = turnCursor + 1 >= activePlayers;
  return { nextCursor, wrapped };
}

function resolveSacrificeChoice(choice) {
  if (choice === "unit") return { essence: 2, cardDraw: 0, coreDamage: 0 };
  if (choice === "core") return { essence: 3, cardDraw: 1, coreDamage: 1 };
  return { essence: 0, cardDraw: 1, coreDamage: 0 };
}

function canPlayCard({ cardsPlayed, limit = 1, sacrificeDone }) {
  return Boolean(sacrificeDone) && cardsPlayed < limit;
}

function canUseSkill({ principalUsed }) {
  return !principalUsed;
}

function determineWinnerState(players, modeId) {
  const survivors = players.filter((player) => player.alive && player.cores > 0);
  if (survivors.length <= 1) return { winner: survivors[0]?.id || null, team: survivors[0]?.team || null };
  if (modeId === "alliance") {
    const teams = [...new Set(survivors.map((player) => player.team))];
    if (teams.length === 1) return { winner: null, team: teams[0] };
  }
  return { winner: null, team: null };
}

module.exports = {
  computeCaptureIncome,
  advanceTurn,
  resolveSacrificeChoice,
  canPlayCard,
  canUseSkill,
  determineWinnerState,
};
