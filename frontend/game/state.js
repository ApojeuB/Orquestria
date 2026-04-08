import {
  GAME_BETA_VERSION,
  GAME_STATE_SCHEMA,
  createInitialState,
  createVersionedSnapshot,
  hydrateVersionedState,
} from "../models.js";

export { GAME_BETA_VERSION, GAME_STATE_SCHEMA, createInitialState };

export function createTurnState() {
  return {
    movedUnits: new Set(),
    actedUnits: new Set(),
    recruited: false,
    mageUsed: false,
    cardsPlayed: 0,
    spellsPlayed: 0,
  };
}

export function serializeGameState(state) {
  return createVersionedSnapshot(state);
}

export function hydrateGameState(state, snapshot, modeDefinitions, resetTurnState) {
  hydrateVersionedState(state, snapshot, modeDefinitions, resetTurnState);
  state.betaVersion = GAME_BETA_VERSION;
  state.schemaVersion = GAME_STATE_SCHEMA;
}
