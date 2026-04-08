const test = require("node:test");
const assert = require("node:assert/strict");
const {
  computeCaptureIncome,
  advanceTurn,
  resolveSacrificeChoice,
  canPlayCard,
  canUseSkill,
  determineWinnerState,
} = require("../backend/gameRuleKernels");

test("economia considera centro, santuario e ossuario de necro", () => {
  const total = computeCaptureIncome({
    resourcesPerTurn: 2,
    cycle: "day",
    factionId: "draco",
    territories: [{ terrain: "center" }, { terrain: "sanctuary" }],
  });
  assert.equal(total, 6);
});

test("turno retorna para zero ao fechar a ordem", () => {
  const result = advanceTurn({ turnCursor: 1, activePlayers: 2 });
  assert.deepEqual(result, { nextCursor: 0, wrapped: true });
});

test("sacrificio por nucleo da essencia, compra e dano no core", () => {
  assert.deepEqual(resolveSacrificeChoice("core"), { essence: 3, cardDraw: 1, coreDamage: 1 });
});

test("carta exige sacrificio resolvido e respeita limite", () => {
  assert.equal(canPlayCard({ cardsPlayed: 0, limit: 1, sacrificeDone: true }), true);
  assert.equal(canPlayCard({ cardsPlayed: 1, limit: 1, sacrificeDone: true }), false);
  assert.equal(canPlayCard({ cardsPlayed: 0, limit: 1, sacrificeDone: false }), false);
});

test("skill so pode ser usada antes de esgotar", () => {
  assert.equal(canUseSkill({ principalUsed: false }), true);
  assert.equal(canUseSkill({ principalUsed: true }), false);
});

test("vitoria em alliance retorna equipe vencedora", () => {
  const result = determineWinnerState([
    { id: 1, team: 1, alive: true, cores: 1 },
    { id: 2, team: 1, alive: true, cores: 1 },
    { id: 3, team: 2, alive: false, cores: 0 },
  ], "alliance");
  assert.deepEqual(result, { winner: null, team: 1 });
});
