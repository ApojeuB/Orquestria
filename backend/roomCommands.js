const MODE_TURN_ORDERS = {
  duel: [0, 1],
  alliance: [0, 2, 1, 3],
  royale: [0, 1, 2, 3],
};

function ensureTurnState(game) {
  game.turnState = game.turnState || {};
  game.turnState.movedUnits = Array.isArray(game.turnState.movedUnits) ? game.turnState.movedUnits : [];
  game.turnState.actedUnits = Array.isArray(game.turnState.actedUnits) ? game.turnState.actedUnits : [];
  game.turnState.recruited = Boolean(game.turnState.recruited);
  game.turnState.mageUsed = Boolean(game.turnState.mageUsed);
  game.turnState.cardsPlayed = Number(game.turnState.cardsPlayed || 0);
}

function getGamePayload(snapshot) {
  if (!snapshot?.game) throw createCommandError(400, "invalid_state", "Sala sem estado jogavel.");
  ensureTurnState(snapshot.game);
  snapshot.game.log = Array.isArray(snapshot.game.log) ? snapshot.game.log : [];
  return snapshot.game;
}

function pushLog(game, message) {
  game.log.push(message);
  if (game.log.length > 120) game.log = game.log.slice(-120);
}

function getPlayer(game, playerId) {
  return game.players.find((player) => player.id === playerId) || null;
}

function getTileById(game, tileId) {
  return game.board.find((tile) => tile.id === tileId) || null;
}

function getUnitById(game, unitId) {
  for (const player of game.players) {
    const unit = player.units.find((entry) => entry.id === unitId);
    if (unit) return unit;
  }
  return null;
}

function countAliveCores(player) {
  return player.units.filter((unit) => unit.type === "core").length;
}

function activeTurnOrder(game) {
  const order = MODE_TURN_ORDERS[game.modeId] || MODE_TURN_ORDERS.duel;
  return order.map((index) => game.players[index]).filter((player) => player && player.alive && countAliveCores(player) > 0);
}

function currentPlayer(game) {
  return activeTurnOrder(game)[game.turnCursor] || null;
}

function neighboringTiles(game, tile) {
  return game.board.filter((candidate) => Math.abs(candidate.x - tile.x) + Math.abs(candidate.y - tile.y) === 1);
}

function getPlayerUnits(player) {
  return player.units.filter((unit) => unit.type !== "core");
}

function allEnemyUnits(game, player) {
  return game.players.flatMap((entry) => entry.units).filter((unit) => unit.ownerId !== player.id);
}

function isTileAccessible(game, unit, tile) {
  if (unit.type === "core") return false;
  const enemies = tile.units.map((id) => getUnitById(game, id)).filter((other) => other && other.ownerId !== unit.ownerId && other.team !== unit.team);
  return enemies.length === 0;
}

function scoreTileForUnit(game, unit, tile) {
  let score = 0;
  if (!tile.ownerId) score += 2;
  if (tile.ownerId && tile.ownerId !== unit.ownerId) score += 3;
  if (tile.terrain === "center") score += 4;
  if (unit.factionId === "sylvarion" && tile.terrain === "forest") score += 3;
  if (unit.factionId === "necro" && tile.terrain === "ossuary") score += 3;
  if (unit.factionId === "draco" && tile.terrain === "drake") score += 3;
  if (unit.factionId === "adapt" && tile.terrain === "mutable") score += 3;
  return score;
}

function moveUnit(game, unit) {
  const currentTile = getTileById(game, unit.tileId);
  const destinations = neighboringTiles(game, currentTile).filter((tile) => isTileAccessible(game, unit, tile));
  if (!destinations.length) throw createCommandError(400, "invalid_move", "A unidade nao encontrou rota valida.");
  const target = [...destinations].sort((a, b) => scoreTileForUnit(game, unit, b) - scoreTileForUnit(game, unit, a))[0];
  currentTile.units = currentTile.units.filter((id) => id !== unit.id);
  target.units.push(unit.id);
  unit.tileId = target.id;
  game.turnState.movedUnits.push(unit.id);
  pushLog(game, `${unit.name} moveu para ${target.terrain}.`);
}

function drawCard(player, game) {
  if (!player.deck.length) {
    if (!player.discard.length) return null;
    player.deck = [...player.discard];
    player.discard = [];
    pushLog(game, `${player.name} reciclou o mini-deck.`);
  }
  const card = player.deck.shift();
  if (card) player.hand.push(card);
  return card || null;
}

function discardCard(player, card) {
  player.hand = player.hand.filter((entry) => entry.instanceId !== card.instanceId);
  player.discard.push(card);
}

function applySkill(game, player) {
  if (player.skills.principalUsed) throw createCommandError(400, "skill_spent", "A skill ja foi usada.");
  const skillId = player.skills.principal;
  const allies = getPlayerUnits(player);
  if (skillId === "legado-fornalha") {
    player.factionResource += 2;
    player.special.furyActive = true;
    player.special.furyTurns = 1;
  } else if (skillId === "voo-interceptacao") {
    allies.slice(0, 2).forEach((unit) => {
      game.turnState.movedUnits = game.turnState.movedUnits.filter((id) => id !== unit.id);
      unit.move += 1;
    });
  } else if (skillId === "escama-imperial") {
    allies.slice(0, 2).forEach((unit) => {
      unit.health = Math.min(unit.maxHealth, unit.health + 2);
    });
  } else if (skillId === "liturgia-restante") {
    player.special.deathEchoes += 2;
  } else if (skillId === "camara-profana") {
    player.special.deathEchoes += 1;
  } else if (skillId === "vazio-persistente") {
    player.special.voidPresence += 2;
    player.special.corruption += 1;
  } else if (skillId === "instinto-primario") {
    allies.slice(0, 2).forEach((unit) => { unit.adaptationStage = Math.min(3, (unit.adaptationStage || 0) + 1); });
  } else if (skillId === "aprendizado-cruel") {
    allies.forEach((unit) => { unit.learnedEffect = "resistencia"; });
  } else if (skillId === "mutacao-estavel") {
    allies.slice(0, 2).forEach((unit) => {
      unit.adaptiveOverload = 0;
      unit.health = Math.min(unit.maxHealth, unit.health + 2);
    });
  } else if (skillId === "raiz-fundadora") {
    player.special.spirit += 2;
  } else if (skillId === "respiracao-bosque") {
    allies.slice(0, 2).forEach((unit) => {
      unit.growth = (unit.growth || 0) + 2;
      unit.health = Math.min(unit.maxHealth, unit.health + 1);
    });
  } else if (skillId === "memoria-verde") {
    allies.slice(0, 2).forEach((unit, index) => {
      unit.health = Math.min(unit.maxHealth, unit.health + (index === 0 ? 2 : 1));
    });
    player.special.spirit += 1;
  }
  player.skills.principalUsed = true;
  pushLog(game, `${player.name} ativou sua Skill.`);
}

function applyCard(game, player, cardId) {
  if (game.turnState.cardsPlayed >= 1) throw createCommandError(400, "card_limit", "Limite de cartas do turno atingido.");
  if (!player.sacrificeDone) throw createCommandError(400, "sacrifice_required", "Resolva o sacrificio antes da carta.");
  const card = player.hand.find((entry) => entry.instanceId === cardId);
  if (!card) throw createCommandError(404, "card_not_found", "Carta nao encontrada na mao.");
  const allies = getPlayerUnits(player);
  const enemies = allEnemyUnits(game, player);
  if (card.id === "marcha-forcada") {
    const unit = allies.find((entry) => game.turnState.movedUnits.includes(entry.id));
    if (unit) game.turnState.movedUnits = game.turnState.movedUnits.filter((id) => id !== unit.id);
  } else if (card.id === "sacrificio-calculado") {
    player.essence += 1;
    drawCard(player, game);
  } else if (card.id === "postura-defensiva") {
    allies.slice(0, 2).forEach((unit) => unit.actionTraits.push("guardado"));
  } else if (card.id === "concentracao-arcana") {
    game.turnState.mageUsed = false;
  } else if (card.id === "asas-sobre-a-muralha") {
    player.factionResource += 2;
    allies.slice(0, 2).forEach((unit) => { unit.health = Math.min(unit.maxHealth, unit.health + 1); });
  } else if (card.id === "brasa-dominante") {
    const unit = allies.find((entry) => entry.dracoSubgenre === "igneo");
    if (unit) unit.actionTraits.push("brasa-dominante");
  } else if (card.id === "voo-tempestario") {
    allies.filter((entry) => entry.dracoSubgenre === "tempestario").slice(0, 2).forEach((unit) => { unit.move += 1; });
  } else if (card.id === "legado-abissal") {
    player.factionResource += 1;
    const target = enemies.sort((a, b) => b.attack - a.attack)[0];
    if (target) target.attack = Math.max(0, target.attack - 1);
  } else if (card.id === "chamado-do-ossario") {
    player.special.deathEchoes += 2;
  } else if (card.id === "forma-profana") {
    const unit = allies[0];
    if (unit) {
      unit.attack += 1;
      unit.actionTraits.push("forma-profana");
    }
  } else if (card.id === "presenca-tumular") {
    player.special.voidPresence += 1;
    player.special.corruption += 1;
  } else if (card.id === "eco-inevitavel") {
    if (player.discard.length) player.deck.push(player.discard.pop());
    drawCard(player, game);
  } else if (card.id === "reescrever-a-carne") {
    const unit = allies[0];
    if (unit) {
      unit.adaptationStage = Math.min(3, (unit.adaptationStage || 0) + 1);
      unit.adaptiveOverload = Math.max(0, (unit.adaptiveOverload || 0) - 1);
    }
  } else if (card.id === "espelho-de-combate") {
    const unit = allies[0];
    const enemy = enemies[0];
    if (unit && enemy) unit.health = Math.min(unit.maxHealth, unit.health + 1);
  } else if (card.id === "cadeia-instintiva") {
    allies.slice(0, 2).forEach((unit) => { unit.adaptationStage = Math.min(3, (unit.adaptationStage || 0) + 1); });
  } else if (card.id === "sobrevivencia-bruta") {
    const unit = allies[0];
    if (unit) {
      unit.health = Math.min(unit.maxHealth, unit.health + 2);
      unit.learnedEffect = "resistencia";
    }
  } else if (card.id === "a-floresta-responde") {
    player.special.spirit += 2;
  } else if (card.id === "seiva-perene") {
    player.special.spirit += 2;
  } else if (card.id === "ciclo-sereno") {
    allies.slice(0, 2).forEach((unit) => { unit.growth = (unit.growth || 0) + 1; });
  } else if (card.id === "vinhas-da-fronteira") {
    enemies.slice(0, 1).forEach((unit) => { unit.health -= 1; });
  }
  discardCard(player, card);
  game.turnState.cardsPlayed += 1;
  pushLog(game, `${player.name} usou a carta ${card.name}.`);
}

function cleanupTemporaryTraits(game) {
  game.players.forEach((player) => {
    player.units.forEach((unit) => {
      unit.actionTraits = (unit.actionTraits || []).filter((trait) => !["guardado", "brasa-dominante"].includes(trait));
    });
  });
}

function endTurn(game) {
  cleanupTemporaryTraits(game);
  const order = activeTurnOrder(game);
  game.turnCursor += 1;
  if (game.turnCursor >= order.length) {
    game.turnCursor = 0;
    const previousCycle = game.cycle;
    if (game.cycle === "night") game.round += 1;
    game.cycle = game.cycle === "day" ? "night" : "day";
    if (previousCycle === "night") {
      game.players.forEach((player) => {
        player.sacrificeDone = false;
        drawCard(player, game);
        player.skills.roundFlags = {};
      });
    }
  }
  game.turnState = { movedUnits: [], actedUnits: [], recruited: false, mageUsed: false, cardsPlayed: 0 };
  const nextPlayer = currentPlayer(game);
  if (nextPlayer) pushLog(game, `Turno de ${nextPlayer.name} no ${game.cycle === "day" ? "Dia" : "Noite"}.`);
}

function createCommandError(statusCode, code, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

function applyRoomCommand(snapshot, command, actorPlayerId) {
  const game = getGamePayload(snapshot);
  const actor = getPlayer(game, actorPlayerId);
  if (!actor) throw createCommandError(403, "slot_missing", "Voce nao controla um jogador nesta sala.");
  const active = currentPlayer(game);
  if (!active || active.id !== actorPlayerId) throw createCommandError(403, "not_your_turn", "Apenas o jogador do turno pode agir.");

  if (command.type === "MOVE_UNIT") {
    const unit = getUnitById(game, command.unitId);
    if (!unit || unit.ownerId !== actorPlayerId) throw createCommandError(403, "forbidden_unit", "A unidade nao pertence ao jogador.");
    if (game.turnState.movedUnits.includes(unit.id)) throw createCommandError(400, "unit_already_moved", "A unidade ja se moveu.");
    moveUnit(game, unit);
  } else if (command.type === "USE_CARD") {
    applyCard(game, actor, command.cardId);
  } else if (command.type === "ACTIVATE_SKILL") {
    applySkill(game, actor);
  } else if (command.type === "END_TURN") {
    endTurn(game);
  } else {
    throw createCommandError(400, "unsupported_command", "Comando ainda nao suportado.");
  }

  snapshot.createdAt = new Date().toISOString();
  return snapshot;
}

module.exports = { applyRoomCommand, createCommandError };
