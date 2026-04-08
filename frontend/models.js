export const GAME_BETA_VERSION = "1.1.0-alpha";
export const GAME_STATE_SCHEMA = 1;

/**
 * @typedef {{ id:number, name:string, factionId:string, essence:number, maxUnits:number, cores:number, units:Array<GameUnit>, deck:Array<GameCard>, hand:Array<GameCard>, discard:Array<GameCard>, grimoireDeck:Array<GameCard>, grimoireHand:Array<GameCard>, grimoireDiscard:Array<GameCard>, alive:boolean, terrainDraft:string[], build:GameBuild, skills:GameSkillLoadout, item:{id:string,used:boolean}, familiar:{id:string,used:boolean,hint:string|null,lastHintKey:string|null}, mageProgress?:{xp:number,level:number,unspent:number,perks:string[]}, special:object }} PlayerRecord
 * @typedef {{ id:string, ownerId:number, type:string, name:string, attack:number, health:number, maxHealth:number, range:number, move:number, tileId:string, evolved:boolean, passive:string, effectSetId?:string|null, triggeredFlags?:Record<string, boolean>, effectCooldowns?:Record<string, number>, summonDecisionDone?:boolean, trapArmed?:boolean }} GameUnit
 * @typedef {{ id:string, name:string, type:string, text:string }} GameCard
 * @typedef {{ id:string, name:string, slot:"principal"|"minor", description:string, factionId:string }} SkillRecord
 * @typedef {{ id:string, name:string, climaxWindow:string, description:string, climaxReady:boolean, climaxTriggered:boolean, genericTestEffect:(string|null) }} GameBuild
 * @typedef {{ principal:string, minor:string, principalUsed:boolean, roundFlags:Record<string, boolean> }} GameSkillLoadout
 * @typedef {{ id:string, name:string, owner:string, members:string[], updatedAt:string, hasSnapshot?:boolean, lastEditor?:string|null }} OnlineRoom
 * @typedef {{ id:string, name:string, cost:number, owned:number }} BoosterRecord
 * @typedef {{ id:string, name:string, rarity?:string, description?:string }} RelicRecord
 * @typedef {{ username:string, wallet:{sigils:number}, inventory:{boosters:Record<string, number>, relics:string[], cosmetics:string[], titles:string[]}, loadout:{equippedRelic:(string|null)}, stats:{boostersOpened:number} }} UserProfile
 */

export function createInitialState(defaultMode) {
  return {
    betaVersion: GAME_BETA_VERSION,
    schemaVersion: GAME_STATE_SCHEMA,
    mode: defaultMode,
    cycle: "day",
    round: 1,
    turnCursor: 0,
    players: [],
    board: [],
    eventDecks: { day: [], night: [], dayDiscard: [], nightDiscard: [] },
    selectedUnitId: null,
    selectedTileId: null,
    log: [],
    lastEvent: null,
    neutralSeed: 0,
    effectState: { pendingChoices: [], eventLog: [], nextDecisionId: 1 },
    turnState: { movedUnits: new Set(), actedUnits: new Set(), recruited: false, mageUsed: false, cardsPlayed: 0, spellsPlayed: 0 },
    targeting: null,
    auth: { user: null, profile: null, rooms: [], activeRoom: null, roomRevision: 0, pollId: null, boosters: [] },
    preGameDrafts: [],
  };
}

export function createVersionedSnapshot(state) {
  return {
    version: GAME_BETA_VERSION,
    schema: GAME_STATE_SCHEMA,
    createdAt: new Date().toISOString(),
    game: {
      modeId: state.mode.id,
      cycle: state.cycle,
      round: state.round,
      turnCursor: state.turnCursor,
      neutralSeed: state.neutralSeed,
      players: JSON.parse(JSON.stringify(state.players)),
      board: JSON.parse(JSON.stringify(state.board)),
      eventDecks: JSON.parse(JSON.stringify(state.eventDecks)),
      lastEvent: state.lastEvent,
      log: JSON.parse(JSON.stringify(state.log || [])),
      effectState: JSON.parse(JSON.stringify(state.effectState || { pendingChoices: [], eventLog: [], nextDecisionId: 1 })),
      turnState: {
        movedUnits: [...(state.turnState?.movedUnits || [])],
        actedUnits: [...(state.turnState?.actedUnits || [])],
        recruited: Boolean(state.turnState?.recruited),
        mageUsed: Boolean(state.turnState?.mageUsed),
        cardsPlayed: Number(state.turnState?.cardsPlayed || 0),
        spellsPlayed: Number(state.turnState?.spellsPlayed || 0),
      },
      targeting: JSON.parse(JSON.stringify(state.targeting || null)),
    },
  };
}

export function hydrateVersionedState(state, snapshot, modeDefinitions, resetTurnState) {
  const payload = snapshot?.game ? snapshot.game : snapshot;
  state.betaVersion = snapshot?.version || GAME_BETA_VERSION;
  state.schemaVersion = snapshot?.schema || GAME_STATE_SCHEMA;
  state.mode = modeDefinitions[payload.modeId] || state.mode;
  state.cycle = payload.cycle;
  state.round = payload.round;
  state.turnCursor = payload.turnCursor;
  state.players = payload.players;
  state.board = payload.board;
  state.eventDecks = payload.eventDecks;
  state.lastEvent = payload.lastEvent;
  state.neutralSeed = payload.neutralSeed || 0;
  state.log = payload.log || [];
  state.effectState = payload.effectState || { pendingChoices: [], eventLog: [], nextDecisionId: 1 };
  state.targeting = payload.targeting || null;
  state.selectedTileId = null;
  state.selectedUnitId = null;
  resetTurnState();
  state.turnState = {
    movedUnits: new Set(payload.turnState?.movedUnits || []),
    actedUnits: new Set(payload.turnState?.actedUnits || []),
    recruited: Boolean(payload.turnState?.recruited),
    mageUsed: Boolean(payload.turnState?.mageUsed),
    cardsPlayed: Number(payload.turnState?.cardsPlayed || 0),
    spellsPlayed: Number(payload.turnState?.spellsPlayed || 0),
  };
}
