// Items: the three things a gift pod can hand you. Original names and art —
// a Turbo Mango to burn, a Bubble Shield to hide in, and a Coconut Slick
// to drop for whoever is tailgating you.

export const ITEMS = {
  mango: { name: 'Turbo Mango', colour: '#ff9f1c', hint: 'SPACE — boost!' },
  bubble: { name: 'Bubble Shield', colour: '#4ecdc4', hint: 'SPACE — shield up' },
  slick: { name: 'Coconut Slick', colour: '#8d6e63', hint: 'SPACE — drop it' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

/** Comeback-weighted draw: leaders get defence, trailers get speed. */
export function drawItem(position, fieldSize, rand) {
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 leading, 1 last
  const mangoW = 0.25 + back * 0.55;
  const bubbleW = 0.45 - back * 0.2;
  const r = rand();
  if (r < mangoW) return 'mango';
  if (r < mangoW + bubbleW) return 'bubble';
  return 'slick';
}

/** Use the held item. Returns a short event string for the HUD toast. */
export function useItem(kart, race) {
  if (!kart.item || kart.spin > 0) return null;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'mango') {
    kart.boost = Math.max(kart.boost, 1.6);
    return `${kart.name} lit a Turbo Mango!`;
  }
  if (kind === 'bubble') {
    kart.shield = 6;
    return `${kart.name} raised a Bubble Shield`;
  }
  race.slicks.push({
    x: kart.x - Math.cos(kart.angle) * 30,
    y: kart.y - Math.sin(kart.angle) * 30,
    owner: kart.id, age: 0,
  });
  return `${kart.name} dropped a Coconut Slick`;
}
