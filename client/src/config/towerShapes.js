// What of each tall building is solid. game/Towers.js draws on these blocks and the collision boxes are
// made from them, so a roof, a crown or a helipad that can be seen can be stood and landed on.
export const isTower = (b) => b.style === 'mirror-skyscraper' || b.style === 'brutalist-office' || (b.style === 'tropical-resort-condo' && b.h >= 28);

const LISTS = {
  'mirror-skyscraper': ['deco', 'pyramid', 'twin', 'disc', 'brace', 'barrel', 'sky', 'fins', 'split', 'helipad', 'rounded', 'sail'],
  'tropical-resort-condo': ['terraces', 'rounded', 'sky', 'deco', 'twin', 'disc', 'barrel', 'split'],
  'brutalist-office': ['fins', 'rounded', 'terraces', 'plant', 'barrel', 'pylon', 'split', 'helipad', 'deco', 'brace', 'pyramid', 'sail'],
};

// A shape needs room to read as what it is
const FITS = {
  twin: (H, L) => H >= 28 && L >= 22,
  sky: (H, L, S) => H >= 34 && S >= 18,
  disc: (H, L, S) => H >= 30 && S >= 22,
  terraces: (H) => H >= 22,
  split: (H, L) => H >= 24 && L >= 18,
  helipad: (H, L, S) => S >= 16,
};

export function towerPlan(b) {
  const n = Number(/\d+$/.exec(b.id)?.[0] || 0);
  const H = b.h;
  const long = b.w >= b.d ? 'x' : 'z';
  const L = Math.max(b.w, b.d);
  const S = Math.min(b.w, b.d);
  const list = LISTS[b.style];
  let design = list[n % list.length];
  for (let i = 1; FITS[design] && !FITS[design](H, L, S); i++) design = list[(n + i) % list.length];
  const e = n % 2 ? 1 : -1;
  // a runs along the long side and c across it; both from the middle of the house
  const box = (a, c, la, lc, top) => (long === 'x' ? { x: a, z: c, w: la, d: lc, top } : { x: c, z: a, w: lc, d: la, top });
  const mid = (share, top) => box(0, 0, L * share, S * share, top);
  const base = (top = H) => mid(1, top);
  const plan = { design, n, e, long, L, S, box };

  if (design === 'deco') {
    // a tall one steps back well below its top, or it is only a box wearing a hat
    const tall = H >= 26;
    const foot = tall ? Math.round(H * 0.62) : H;
    plan.spine = tall && n % 4 < 2;
    if (plan.spine) {
      const shoulders = [-1, 1].map((s) => box(s * L * 0.31, 0, L * 0.22, S * 0.8, Math.round(H * 0.83)));
      plan.blocks = [base(foot), ...shoulders, box(0, 0, L * 0.4, S * 0.84, H + 5), mid(0.22, H + 13)];
    } else if (tall) plan.blocks = [base(foot), mid(0.78, Math.round(H * 0.84)), mid(0.58, H + 3), mid(0.38, H + 9), mid(0.2, H + 14)];
    else plan.blocks = [base(), mid(0.76, H + 5), mid(0.52, H + 10), mid(0.3, H + 14)];
  } else if (design === 'sail') {
    // a roof sloping up one way, solid in six steps under it
    plan.rise = Math.min(16, Math.round(L * 0.45));
    plan.blocks = [base(), ...[0, 1, 2, 3, 4, 5].map((i) => box(e * ((i + 0.5) / 6 - 0.5) * L * 0.94, 0, (L * 0.94) / 6, S * 0.86, H + (plan.rise * (i + 0.5)) / 6))];
  } else if (design === 'pyramid') {
    plan.rise = Math.min(16, Math.round(S * 0.5) + 2);
    plan.blocks = [base(), mid(0.62, H + plan.rise * 0.45), mid(0.3, H + plan.rise * 0.85)];
  }
  else if (design === 'barrel') {
    plan.r = S * 0.4;
    plan.rise = Math.min(8, plan.r);
    plan.blocks = [base(), box(0, 0, L * 0.92, plan.r * 1.5, H + plan.rise * 0.65), box(0, 0, L * 0.92, plan.r * 0.9, H + plan.rise * 0.9)];
  } else if (design === 'disc') {
    plan.r = Math.min(11, S * 0.48);
    // a round shaft stands on a square foot, so the saucer has something of its own to sit on
    plan.shaft = S * 0.66;
    const foot = Math.max(13, Math.round(H * 0.45));
    plan.blocks = [base(foot), box(0, 0, plan.shaft * 0.86, plan.shaft * 0.86, H), box(0, 0, plan.r * 1.7, plan.r * 1.7, H + 7.2)];
  } else if (design === 'fins') {
    // two combs, taller in the middle than at the ends
    const comb = [-1, 1].flatMap((s) => [-1, 0, 1].map((k) => box(k * L * 0.32, s * (S / 2 - 0.5), L * 0.32, 1, H + (k ? 4 : 10))));
    plan.blocks = [base(), ...comb];
  }
  else if (design === 'twin') {
    const foot = Math.max(13, Math.round(H * 0.32));
    const len = (L - 7) / 2;
    const half = (s, top) => box(s * (3.5 + len / 2), 0, len, S * 0.82, top);
    // the last is the lift shaft under the bridge: the rest of the gap is open air
    plan.blocks = [base(foot), half(-e, H), half(e, H - 6), box(0, 0, 2.4, 2.4, H - 8)];
  } else if (design === 'split') {
    const foot = Math.max(13, Math.round(H * 0.5));
    plan.blocks = [base(foot), box(-e * L * 0.24, 0, L * 0.5, S * 0.92, H + 6), box(e * L * 0.26, 0, L * 0.48, S * 0.76, Math.max(foot + 4, H * 0.8))];
  } else if (design === 'terraces') {
    const foot = Math.max(13, Math.round(H * 0.42));
    plan.blocks = [base(foot), box(-e * L * 0.12, 0, L * 0.76, S * 0.86, foot + (H - foot) * 0.5), box(-e * L * 0.24, 0, L * 0.52, S * 0.7, H)];
  } else if (design === 'sky') plan.blocks = [base(), mid(0.5, H + 3)];
  else if (design === 'rounded') plan.blocks = [base(), mid(0.5, H + 3.5)];
  else if (design === 'brace') plan.blocks = [base(), mid(0.4, H + 3)];
  else if (design === 'plant') plan.blocks = [base(), mid(0.55, H + 3.2)];
  else if (design === 'pylon') plan.blocks = [base(), box(e * (L / 2 - 2.2), (n % 4 < 2 ? 1 : -1) * (S / 2 - 2.2), 4.4, 4.4, H + 12)];
  else {
    const pad = Math.min(11, S * 0.62);
    plan.pad = pad;
    plan.blocks = [base(), box(e * (L / 2 - pad / 2 - 0.5), 0, pad, pad, H + 5)];
  }
  return plan;
}

export const towerBoxes = (b) => towerPlan(b).blocks.map(({ x, z, w, d, top }) => ({
  id: b.id, minX: b.x + x - w / 2, maxX: b.x + x + w / 2, minZ: b.z + z - d / 2, maxZ: b.z + z + d / 2, maxY: top,
}));
