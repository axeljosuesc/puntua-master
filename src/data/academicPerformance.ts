import { rankFor, rankScale } from './diagnostic';
import { components } from './diagnosticComponents';
import type { RankName, Result } from '../types/puntuaVisual';

export const rankIntervals = [...rankScale].reverse().map(([minimum, name], index, scale) => ({
  name,
  minimum,
  maximum: index + 1 < scale.length ? scale[index + 1][0] - 1 : 100,
}));

const rankOrder = new Map<RankName, number>(rankIntervals.map(({ name }, index) => [name, index]));

export function weakestComponent(results: readonly Pick<Result, 'subject' | 'percentage'>[]) {
  let weakest: { subject: Result['subject']; percentage: number; rank: RankName } | undefined;

  for (const { id } of components) {
    const result = results.find(item => item.subject === id);
    if (!result || !Number.isFinite(result.percentage) || result.percentage < 0 || result.percentage > 100) continue;

    const rank = rankFor(result.percentage);
    if (!weakest || rankOrder.get(rank)! < rankOrder.get(weakest.rank)!
      || (rank === weakest.rank && result.percentage < weakest.percentage)) {
      weakest = { subject: id, percentage: result.percentage, rank };
    }
  }
  return weakest;
}
