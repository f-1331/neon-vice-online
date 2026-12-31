// Shared by the radar and the big map, so a place looks the same on both
export const OUTER_ISLAND_FILLS = {
  'windward-key': '#7d9f8a',
  'mangrove-cay': '#2f7a5c',
  'harvest-island': '#c2a646',
};

export const PLACE_ICONS = {
  windfarm: '💨', telescope: '🔭', camp: '⛺', lookout: '🗼',
  fair: '🎡', boardwalk: '🌿', stilts: '🏘️', waterpark: '🌊',
  farm: '🚜', sunflowers: '🌻', millpond: '🦆', orchard: '🍊',
  market: '🛒', palmhouse: '🌴', drivein: '🎬', skatepark: '🛹',
  slides: '🦩', containers: '📦', solar: '🔆', courts: '🏀',
  clock: '🕒', koi: '🐟', kart: '🏁', bandshell: '🎵',
};

export function drawPlaceIcon(ctx, kind, x, y, size) {
  ctx.beginPath();
  ctx.arc(x, y, size * 0.68, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9, 6, 22, 0.82)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#34d399';
  ctx.stroke();
  ctx.fillStyle = '#d1fae5';
  ctx.font = `${size * 0.85}px "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(PLACE_ICONS[kind] || '•', x, y);
}
