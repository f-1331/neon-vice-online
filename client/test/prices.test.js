import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalSoloSocket } from '../src/net/LocalGameBridge.js';
import { P2PHostSocket } from '../src/net/PeerMultiplayerBridge.js';
import * as E from '../src/config/economy.js';
import { STREET_RACES, STUNT_REWARD } from '../src/config/sideActivities.js';

const SHELVES = [
  E.TACTICAL_GEAR_ITEMS, E.WEAPON_SHOP_ITEMS, E.PLAYER_PERKS_SHOP, E.DESIGNER_OUTFITS_SHOP,
  E.HAIR_STYLES_SHOP, E.HAIR_COLORS_SHOP, E.ACCESSORIES_SHOP,
];

test('The price on the shop shelf is the price taken, alone and online', () => {
  const solo = new LocalSoloSocket({ nickname: 'Buyer', outfit: 'tommy-hawaiian' });
  const p2p = new P2PHostSocket({ nickname: 'Buyer', outfit: 'tommy-hawaiian', roomName: 'Shop', isPrivate: false, maxPlayers: 4 });
  const sides = [
    [solo, solo.player, (p) => solo.emit('shop:buy', p, () => {})],
    [p2p, p2p.players.get(p2p.id), (p) => p2p._handleAction(p2p.id, 'shop:buy', p, () => {})],
  ];
  try {
    for (const [room, player, buy] of sides) {
      const car = [...room.vehicles.values()][0];
      for (const item of SHELVES.flat().filter((i) => i.cost > 0)) {
        Object.assign(player, { cash: 500000, health: 40, armor: 0, wantedStars: 2 });
        Object.assign(car, { x: player.x, z: player.z, fuel: 10 });
        buy({ itemId: item.id });
        assert.equal(500000 - player.cash, item.cost, item.id);
      }
    }
  } finally {
    solo.destroy();
    p2p.destroy();
  }
});

test('Street cash cannot pay more than the host allows, and every race win beats its entry fee', () => {
  const solo = new LocalSoloSocket({ nickname: 'Earner', outfit: 'tommy-hawaiian' });
  try {
    solo.player.cash = 0;
    solo.emit('story:reward', { chapterId: 'stunt-ped-1', rewardCash: 9999 }, () => {});
    assert.equal(solo.player.cash, STUNT_REWARD);
    for (const r of STREET_RACES) assert.ok(r.reward > r.entryFee, r.id);
  } finally {
    solo.destroy();
  }
});
