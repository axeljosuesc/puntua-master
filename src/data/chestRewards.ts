import { chests, itemIds, weightTotal, type ChestId, type ItemId } from './shopCatalog';

export function drawRewards(chestId: ChestId, random: () => number = Math.random): ItemId[] {
  const { count, weights } = chests[chestId];
  return Array.from({ length: count }, () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('Sorteo fuera de rango');
    let ticket = Math.floor(value * weightTotal);
    for (const item of itemIds) {
      ticket -= weights[item];
      if (ticket < 0) return item;
    }
    throw new Error('Distribución de recompensas incompleta');
  });
}
