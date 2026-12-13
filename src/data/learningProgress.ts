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
export async function loadLearningProgress(): Promise<LearningProgress> {
  const { data, error } = await client().rpc('learning_progress');
  if (error) throw new Error(error.message);
  return data;
}
export function currentWeakness(progress: LearningProgress, diagnostic: readonly Pick<Result,'subject'|'percentage'>[]) {
  const candidates = components.flatMap(({ id }) => {
    const score = progress[id];
    const percentage = score?.total ? 100 * score.correct / score.total : diagnostic.find(item => item.subject === id)?.percentage;
    if (percentage === undefined) return [];
    const rank = xpRank(score?.xp ?? 0);
    return [{ subject: id, percentage, rank: rank.name, minimum: rank.minimum }];
  });
  candidates.sort((a,b) => a.minimum-b.minimum || a.percentage-b.percentage);
  const first = candidates[0];
  return first && { ...first, percentage: Math.round(first.percentage) };
}
