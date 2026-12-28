import { client } from '../../lib/supabase';
import { learningComponents } from './learningQuiz';
import { loadProfileDiagnostic } from './puntuaVisualProfile';
import { loadLearningProgress } from './learningProgress';
import type { Snapshot } from './adaptiveEngine';

export async function loadPath(userId?: string): Promise<Snapshot & { notice?: string }> {
  if (userId) {
    const { data, error } = await client().rpc('learning_path');
    if (!error && Array.isArray(data?.topics) && data.topics.length && Array.isArray(data.history)) return data;
    if (error && error.code !== 'PGRST202') throw new Error(error.message);
  }
  // Old servers and guests can still practise by component.
  const [{ diagnostic }, progress] = await Promise.all([
    loadProfileDiagnostic(userId), userId ? loadLearningProgress() : Promise.resolve(undefined),
  ]);
  return {
    history: [],
    notice: userId ? 'Práctica por área. El catálogo de temas aún no está habilitado.'
      : 'Ruta inicial por diagnóstico. Inicia sesión para guardar tu ruta y elegir temas.',
    topics: learningComponents.map(component => {
      const percentage = diagnostic?.results.find(r => r.subject === component)?.percentage;
      const prior = (2 + 3 * (percentage ?? 50) / 100) / 7;
      const score = progress?.[component];
      return { component, subject: '', block: '', attempts: score?.total ? 1 : 0, last: null,
        available: 0, mastery: ((score?.correct ?? 0) + 8 * prior) / ((score?.total ?? 0) + 8) };
    }),
  };
}
