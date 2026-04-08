export function drawIntoHand(player, amount, shuffleFn, logFn) {
  for (let i = 0; i < amount; i += 1) {
    if (!player.deck.length) {
      if (!player.discard.length) return;
      player.deck = shuffleFn(player.discard);
      player.discard = [];
      logFn(`${player.name} reciclou o descarte e reformou o mini-deck.`);
    }
    const card = player.deck.shift();
    if (card) player.hand.push(card);
  }
}

export function discardFromHand(player, card) {
  player.hand = player.hand.filter((entry) => entry.instanceId !== card.instanceId);
  player.discard.push(card);
}

export function recycleDiscardPile(players, logFn) {
  players.forEach((player) => {
    if (!player.discard.length) return;
    const recycled = player.discard.pop();
    player.deck.push(recycled);
    logFn(`${player.name} reciclou 1 carta tatica para o fundo do mini-deck.`);
  });
}
