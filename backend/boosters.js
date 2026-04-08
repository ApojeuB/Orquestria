const BOOSTER_DEFINITIONS = {
  ember: {
    id: "ember",
    name: "Booster Ember",
    cost: 100,
    rewards: [
      { type: "relic", value: "cronica-do-sol" },
      { type: "relic", value: "escama-ritual" },
      { type: "title", value: "Forjado no Eclipse" },
      { type: "sigils", value: 45 },
      { type: "cosmetic", value: "moldura-brasa" },
    ],
  },
  void: {
    id: "void",
    name: "Booster Void",
    cost: 160,
    rewards: [
      { type: "relic", value: "osso-lunar" },
      { type: "relic", value: "mente-espelhada" },
      { type: "relic", value: "broto-antigo" },
      { type: "title", value: "Chamado do Vazio" },
      { type: "sigils", value: 70 },
      { type: "cosmetic", value: "aura-umbra" },
    ],
  },
};

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function rollBoosterRewards(booster) {
  return shuffle([...booster.rewards]).slice(0, 3).map((reward) => ({ ...reward }));
}

function applyRewards(user, rewards) {
  rewards.forEach((reward) => {
    if (reward.type === "sigils") user.wallet.sigils += reward.value;
    if (reward.type === "relic" && !user.inventory.relics.includes(reward.value)) user.inventory.relics.push(reward.value);
    if (reward.type === "cosmetic" && !user.inventory.cosmetics.includes(reward.value)) user.inventory.cosmetics.push(reward.value);
    if (reward.type === "title" && !user.inventory.titles.includes(reward.value)) user.inventory.titles.push(reward.value);
  });
}

module.exports = { BOOSTER_DEFINITIONS, rollBoosterRewards, applyRewards };
