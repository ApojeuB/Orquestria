function appendDecision(state, decision) {
  const id = `fx-${state.effectState.nextDecisionId++}`;
  state.effectState.pendingChoices.push({ id, ...decision });
  return id;
}

function removeDecision(state, decisionId) {
  state.effectState.pendingChoices = state.effectState.pendingChoices.filter((entry) => entry.id !== decisionId);
}

function markTriggered(unit, key) {
  unit.triggeredFlags = unit.triggeredFlags || {};
  unit.triggeredFlags[key] = true;
}

function wasTriggered(unit, key) {
  return Boolean(unit.triggeredFlags?.[key]);
}

const effectCatalog = {
  "draco-fury-initiate": {
    onSummonOptional: [
      {
        id: "ignite-fury",
        label: "Entrar em Furia",
        text: "Ao entrar, pode converter o legado em Furia imediata.",
        resolve({ unit, helpers }) {
          unit.actionTraits.push("brasa-dominante");
          unit.furyPassive = true;
          helpers.pushLog(`${unit.name} escolheu despertar em Furia ao entrar no campo.`);
        },
      },
    ],
    activated: [
      {
        id: "channel-gems",
        label: "Canalizar Gemas",
        text: "Em campo: gaste presenca draconica para ganhar pressao ofensiva.",
        canActivate({ player, unit }) {
          return !unit.effectCooldowns?.["channel-gems"] && (player.factionResource > 0 || helpersSafeGemPool(player) > 0);
        },
        resolve({ player, unit, helpers }) {
          unit.effectCooldowns = unit.effectCooldowns || {};
          unit.effectCooldowns["channel-gems"] = 1;
          unit.attack += 1;
          unit.actionTraits.push("brasa-dominante");
          if (player.factionResource > 0) player.factionResource -= 1;
          helpers.pushLog(`${unit.name} canalizou legado draconico e recebeu +1 ataque ate o fim do turno.`);
        },
      },
    ],
  },
  "necro-skull-collector": {
    triggers: [
      {
        id: "skull-on-kill",
        event: "UNIT_DEFEATED",
        text: "Quando esta unidade derrota outra, o jogador recebe contadores de skull.",
        condition({ event, unit }) {
          return event.killerId === unit.id;
        },
        resolve({ event, player, unit, helpers }) {
          markTriggered(unit, `${event.sequence}-kill`);
          player.special.deathEchoes += 1;
          player.special.voidPresence += 1;
          helpers.syncFactionResource(player);
          helpers.pushLog(`${unit.name} colheu a morte inimiga e gerou 1 Skull e 1 Presenca do Vazio.`);
        },
      },
    ],
  },
  "sylvarion-trap-setter": {
    onSummonOptional: [
      {
        id: "seed-trap",
        label: "Plantar Armadilha",
        text: "Ao entrar, pode plantar uma armadilha enraizada no proprio territorio.",
        resolve({ player, unit, helpers }) {
          const trap = helpers.createTrap(player, unit.tileId, {
            name: "Armadilha de Vinhas",
            passive: "Quando um inimigo entrar neste territorio, sofre 1 de dano.",
            effectSetId: "sylvarion-vine-trap",
          });
          helpers.pushLog(`${unit.name} plantou ${trap.name} em ${helpers.getTileName(unit.tileId)}.`);
        },
      },
    ],
  },
  "sylvarion-vine-trap": {
    triggers: [
      {
        id: "trap-on-enter",
        event: "UNIT_ENTERED_TILE",
        text: "Armadilha: quando um inimigo entra no territorio, sofre 1 de dano.",
        condition({ event, unit }) {
          return unit.trapArmed && event.tileId === unit.tileId && event.unitOwnerId !== unit.ownerId;
        },
        resolve({ event, unit, helpers }) {
          const intruder = helpers.getUnitById(event.unitId);
          if (!intruder) return;
          intruder.health -= 1;
          helpers.pushLog(`${unit.name} disparou e causou 1 de dano em ${intruder.name}.`);
          helpers.checkUnitDeath(intruder, unit);
          unit.trapArmed = false;
        },
      },
    ],
  },
  "adapt-battle-learner": {
    activated: [
      {
        id: "adapt-on-field",
        label: "Adaptar em Campo",
        text: "Em campo: aprende com a mesa e ganha um pequeno ajuste.",
        canActivate({ unit }) {
          return !unit.effectCooldowns?.["adapt-on-field"];
        },
        resolve({ unit, helpers }) {
          unit.effectCooldowns = unit.effectCooldowns || {};
          unit.effectCooldowns["adapt-on-field"] = 1;
          unit.adaptationStage = Math.min(3, (unit.adaptationStage || 0) + 1);
          if (!unit.learnedEffect) unit.learnedEffect = "resistencia";
          helpers.pushLog(`${unit.name} se adaptou em campo e elevou sua cadeia evolutiva.`);
        },
      },
    ],
  },
};

function helpersSafeGemPool(player) {
  return Object.values(player.special?.dracoGems || {}).reduce((total, value) => total + value, 0);
}

export function assignEffectSet(unit) {
  if (unit.type === "trap") return unit.effectSetId || null;
  if (unit.factionId === "draco" && /Lancador de Brasas|Arauto da Brasa|Incinerador Carmesim/.test(unit.name)) return "draco-fury-initiate";
  if (unit.factionId === "necro" && /Arqueiro da Cripta|Viuva de Cinzas|Corista do Vazio/.test(unit.name)) return "necro-skull-collector";
  if (unit.factionId === "sylvarion" && /Corifeu das Vinhas|Vinculador Selvagem/.test(unit.name)) return "sylvarion-trap-setter";
  if (unit.factionId === "adapt" && /Mimetico de Fronteira|Predador Modular|Eco de Pele/.test(unit.name)) return "adapt-battle-learner";
  return unit.effectSetId || null;
}

export function emitGameEvent(state, event, helpers) {
  state.effectState = state.effectState || { pendingChoices: [], eventLog: [], nextDecisionId: 1 };
  const sequence = state.effectState.eventLog.length + 1;
  const enrichedEvent = { sequence, ...event };
  state.effectState.eventLog.push(enrichedEvent);
  if (state.effectState.eventLog.length > 60) state.effectState.eventLog = state.effectState.eventLog.slice(-60);

  const allUnits = helpers.allUnitsOnBoard();
  allUnits.forEach((unit) => {
    const effectSetId = unit.effectSetId || assignEffectSet(unit);
    if (!effectSetId) return;
    unit.effectSetId = effectSetId;
    const definition = effectCatalog[effectSetId];
    if (!definition) return;

    if (enrichedEvent.type === "UNIT_SUMMONED" && enrichedEvent.unitId === unit.id && definition.onSummonOptional && !unit.summonDecisionDone) {
      definition.onSummonOptional.forEach((effect) => {
        appendDecision(state, {
          type: "onSummonOptional",
          playerId: unit.ownerId,
          unitId: unit.id,
          effectSetId,
          effectId: effect.id,
          label: effect.label,
          text: effect.text,
          eventType: enrichedEvent.type,
        });
      });
      unit.summonDecisionDone = true;
    }

    (definition.triggers || []).forEach((effect) => {
      if (effect.event !== enrichedEvent.type) return;
      const player = helpers.getPlayer(unit.ownerId);
      if (!player) return;
      if (!effect.condition({ event: enrichedEvent, unit, player, helpers })) return;
      effect.resolve({ event: enrichedEvent, unit, player, helpers });
    });
  });
}

export function getPendingChoicesForPlayer(state, playerId) {
  return (state.effectState?.pendingChoices || []).filter((entry) => entry.playerId === playerId);
}

export function resolvePendingChoice(state, decisionId, shouldActivate, helpers) {
  const decision = (state.effectState?.pendingChoices || []).find((entry) => entry.id === decisionId);
  if (!decision) return false;
  const unit = helpers.getUnitById(decision.unitId);
  const player = helpers.getPlayer(decision.playerId);
  const definition = effectCatalog[decision.effectSetId];
  const effect = definition?.onSummonOptional?.find((entry) => entry.id === decision.effectId);
  if (decision.type === "onSummonOptional" && shouldActivate && unit && player && effect) {
    effect.resolve({ unit, player, helpers });
  } else if (unit) {
    helpers.pushLog(`${unit.name} entrou em campo sem ativar ${decision.label}.`);
  }
  removeDecision(state, decisionId);
  return true;
}

export function getActivatedEffectsForUnit(unit, player, helpers) {
  const effectSetId = unit.effectSetId || assignEffectSet(unit);
  const definition = effectCatalog[effectSetId];
  if (!definition?.activated?.length) return [];
  return definition.activated
    .filter((effect) => !effect.canActivate || effect.canActivate({ unit, player, helpers }))
    .map((effect) => ({ id: effect.id, label: effect.label, text: effect.text }));
}

export function activateFieldEffect(state, unitId, effectId, helpers) {
  const unit = helpers.getUnitById(unitId);
  if (!unit) return false;
  const player = helpers.getPlayer(unit.ownerId);
  const effectSetId = unit.effectSetId || assignEffectSet(unit);
  const definition = effectCatalog[effectSetId];
  const effect = definition?.activated?.find((entry) => entry.id === effectId);
  if (!player || !effect) return false;
  if (effect.canActivate && !effect.canActivate({ unit, player, helpers })) return false;
  effect.resolve({ unit, player, helpers });
  return true;
}

export function tickEffectCooldowns(player) {
  player.units.forEach((unit) => {
    const next = {};
    Object.entries(unit.effectCooldowns || {}).forEach(([key, value]) => {
      if (value > 1) next[key] = value - 1;
    });
    unit.effectCooldowns = next;
  });
}
