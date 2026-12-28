import { client } from '../../lib/supabase';
import type { RankName, SubjectId, Result } from '../types/puntuaVisual';
import { components } from './diagnosticComponents';

export const xpRanks: readonly { name: RankName; minimum: number }[] = [
  { name: 'Postulante', minimum: 0 }, { name: 'Aspirante', minimum: 1000 },
  { name: 'Competidor', minimum: 2500 }, { name: 'Candidato', minimum: 5000 },
  { name: 'Destacado', minimum: 7500 }, { name: 'Sobresaliente', minimum: 10000 },
];
export const xpRank = (xp: number) => [...xpRanks].reverse().find(rank => xp >= rank.minimum) ?? xpRanks[0];
export type LearningProgress = Partial<Record<SubjectId, { xp: number; correct: number; total: number }>>;
export const activeRankComponents: readonly SubjectId[] = ['math', 'language', 'social', 'science'];
export type ComponentXp = Partial<Record<SubjectId, number>>;

export function generalRank(xp: ComponentXp, active = activeRankComponents) {
  const sum = active.reduce((total, id) => total + xpRanks.indexOf(xpRank(xp[id] ?? 0)) + 1, 0);
  const average = active.length ? sum / active.length : 1;
  const level = Math.max(1, Math.min(xpRanks.length, Math.round(average)));
  return { ...xpRanks[level - 1], level, average };
}

export function componentXp(progress: LearningProgress): ComponentXp {
  return Object.fromEntries(Object.entries(progress).map(([id, value]) => [id, value.xp]));
}

export function generalRankTransition(xp: ComponentXp, changes: Partial<Record<SubjectId, [number, number]>>) {
  const before = { ...xp };
  const after = { ...xp };
  for (const id of activeRankComponents) {
    const change = changes[id];
    if (change) [before[id], after[id]] = change;
  }
  return { before: generalRank(before), after: generalRank(after) };
}

export async function loadLearningProgress(): Promise<LearningProgress> {
  const { data, error } = await client().rpc('learning_progress');
  if (error) throw new Error(error.message);
  return data;
}
export function currentWeakness(progress: LearningProgress, diagnostic: readonly Pick<Result,'subject'|'percentage'>[]) {
  const candidates = components.flatMap(({ id }) => {
    if (!activeRankComponents.includes(id)) return [];
    const score = progress[id];
    const prior = diagnostic.find(item => item.subject === id)?.percentage;
    const percentage = score?.total
      ? (100 * score.correct + 4 * (prior ?? 50)) / (score.total + 4)
      : prior;
    if (percentage === undefined) return [];
    const rank = xpRank(score?.xp ?? 0);
    return [{ subject: id, percentage, rank: rank.name, minimum: rank.minimum }];
  });
  candidates.sort((a,b) => a.percentage-b.percentage);
  const first = candidates[0];
  return first && { ...first, percentage: Math.round(first.percentage) };
}
