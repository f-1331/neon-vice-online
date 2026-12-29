// The dealer owns the deck: players only send deal / hit / stand / double, never a result.
// Same file as client/src/net/blackjack.js (the client is its own server in solo and peer-to-peer play); a test keeps them equal.
const SUITS = [['♠', false], ['♥', true], ['♦', true], ['♣', false]];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const hands = new WeakMap(); // player -> open hand, kept out of anything sent to other players

export function scoreHand(cards) {
  let total = cards.reduce((sum, c) => sum + c.value, 0);
  let aces = cards.filter((c) => c.label === 'A').length;
  while (total > 21 && aces-- > 0) total -= 10;
  return total;
}

function newDeck() {
  const deck = SUITS.flatMap(([suit, red]) =>
    RANKS.map((label) => ({ label, value: label === 'A' ? 11 : Number(label) || 10, suit, red }))
  );
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function view(player, h, extra) {
  return { ok: true, game: 'blackjack', bet: h.bet, playerHand: [...h.player], cash: player.cash, ...extra };
}

// The bet was taken when dealt, so walking away mid-hand loses it.
function settle(player, h, returned, summary) {
  hands.delete(player);
  player.cash += returned;
  const netDelta = returned - h.bet;
  return view(player, h, { phase: 'done', dealerHand: [...h.dealer], payout: returned, netDelta, won: netDelta > 0, summary });
}

function dealerTurn(player, h) {
  while (scoreHand(h.dealer) < 17) h.dealer.push(h.deck.pop());
  const p = scoreHand(h.player);
  const d = scoreHand(h.dealer);
  if (d > 21) return settle(player, h, h.bet * 2, `Dealer went over with ${d}. You win!`);
  if (p > d) return settle(player, h, h.bet * 2, `Your ${p} beats the dealer's ${d}!`);
  if (p === d) return settle(player, h, h.bet, `Push at ${p}. Bet returned.`);
  return settle(player, h, 0, `Dealer's ${d} beats your ${p}.`);
}

export function playBlackjack(player, { action, bet: rawBet } = {}, deck = newDeck()) {
  let h = hands.get(player);
  if (action === 'deal') {
    // A closed window can leave a hand open: show it again instead of taking a second bet
    if (h) return view(player, h, { phase: 'playing', dealerHand: [h.dealer[0]] });
    const bet = Math.round(Number(rawBet) || 0);
    if (bet < 10 || bet > 2500) return { ok: false, error: 'Bet must be between $10 and $2,500.' };
    if (player.cash < bet) return { ok: false, error: 'Not enough cash for this bet!' };
    player.cash -= bet;
    h = { bet, deck, player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()] };
    hands.set(player, h);
    const p = scoreHand(h.player) === 21;
    const d = scoreHand(h.dealer) === 21;
    if (p && d) return settle(player, h, bet, 'Push! Both hands are a natural 21.');
    if (p) return settle(player, h, bet + Math.round(bet * 1.5), 'BLACKJACK! Natural 21 pays 3:2!');
    if (d) return settle(player, h, 0, 'The dealer has a natural 21.');
    return view(player, h, { phase: 'playing', dealerHand: [h.dealer[0]] });
  }
  if (!h) return { ok: false, error: 'Deal a hand first.' };
  if (action === 'stand') return dealerTurn(player, h);
  if (action !== 'hit' && action !== 'double') return { ok: false, error: 'Invalid blackjack move.' };
  if (action === 'double') {
    if (h.player.length !== 2) return { ok: false, error: 'You can only double on your first two cards.' };
    if (player.cash < h.bet) return { ok: false, error: 'Not enough cash to double.' };
    player.cash -= h.bet;
    h.bet *= 2;
  }
  h.player.push(h.deck.pop());
  const p = scoreHand(h.player);
  if (p > 21) return settle(player, h, 0, `Over 21 with ${p}. Dealer wins.`);
  if (action === 'double' || p === 21) return dealerTurn(player, h);
  return view(player, h, { phase: 'playing', dealerHand: [h.dealer[0]] });
}
