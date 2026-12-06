import AsyncStorage from '@react-native-async-storage/async-storage';

import { client } from '../../lib/supabase';
import { components, type ComponentId } from './diagnosticComponents';
import { questions, type OptionId } from './DiagnosticaQuestions';

export type PriorKnowledge = Partial<Record<ComponentId, string[]>>;
export type Answers = Partial<Record<number, OptionId>>;
export type Attempt = { id: string; studentId: string; prior: PriorKnowledge; answers: Answers; startedAt: string };
export type CompletedAttempt = Attempt & { completedAt: string };

export const rankScale = [
  [100, 'Sobresaliente'], [85, 'Destacado'], [70, 'Candidato'],
  [55, 'Competidor'], [35, 'Aspirante'], [0, 'Postulante'],
] as const;

export function rankFor(percentage: number) {
  return rankScale.find(([threshold]) => percentage >= threshold)?.[1] ?? 'Postulante';
}

export function summarize(attempt: Attempt) {
  const answers = questions.map(question => ({
    questionId: question.id,
    componentId: question.component,
    selectedOptionId: attempt.answers[question.id],
    correctOptionId: question.correct,
    isCorrect: attempt.answers[question.id] === question.correct,
  }));
  const correct = answers.filter(answer => answer.isCorrect).length;
  const percentage = Math.round(100 * correct / questions.length);
  const results = components.map(component => {
    const selectedTopics = attempt.prior[component.id] ?? [];
    const correct = answers.filter(answer => answer.componentId === component.id && answer.isCorrect).length;
    const percentage = Math.round(100 * correct / 3);
    return { componentId: component.id, correct, percentage, rank: rankFor(percentage),
      selectedTopics, selectedAll: selectedTopics.length === component.topics.length };
  });
  const recommendations = results.filter(result => result.correct < 3 || result.selectedTopics.length > 0)
    .sort((a, b) => a.correct - b.correct || Number(b.selectedTopics.length > 0) - Number(a.selectedTopics.length > 0))
    .map(result => ({
      componentId: result.componentId,
      reason: result.selectedTopics.length > 0
        ? result.correct < 3 ? 'Dificultad indicada y aciertos por reforzar.' : 'Dificultad indicada en la autoevaluación.'
        : 'Conviene practicar por el resultado del diagnóstico.',
    }));
  return { answers, correct, incorrect: questions.length - correct, percentage,
    rank: rankFor(percentage), results, recommendations };
}

function newId() {
  // Local record identifier. Cloud ownership comes from Supabase Auth.
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

const guestKey = 'puntua:diagnostic:guest-id';
export const readGuestId = () => AsyncStorage.getItem(guestKey);
const localKey = (studentId: string) => 'puntua:diagnostic:v1:' + studentId;

export async function createAttempt(prior: PriorKnowledge, userId?: string): Promise<Attempt> {
  let studentId = userId;
  if (!studentId) {
    studentId = await readGuestId() ?? 'guest-' + newId();
    await AsyncStorage.setItem(guestKey, studentId);
  }
  const attempt = { id: newId(), studentId, prior, startedAt: new Date().toISOString(), answers: {} };
  await AsyncStorage.setItem(localKey(studentId) + ':draft', JSON.stringify(attempt));
  return attempt;
}

export async function saveAttempt(attempt: CompletedAttempt, userId?: string) {
  await AsyncStorage.setItem(localKey(attempt.studentId) + ':' + attempt.id,
    JSON.stringify({ ...attempt, summary: summarize(attempt) }));
  if (userId) {
    const { error } = await client().rpc('submit_diagnostic', {
      attempt_id: attempt.id, started_at: attempt.startedAt, finished_at: attempt.completedAt,
      prior: attempt.prior, answers: attempt.answers,
    });
    if (error) throw error;
  }
  await AsyncStorage.setItem(localKey(attempt.studentId) + ':latest', attempt.id);
  await AsyncStorage.removeItem(localKey(attempt.studentId) + ':draft');
}

export async function saveDraft(attempt: Attempt) {
  await AsyncStorage.setItem(localKey(attempt.studentId) + ':draft', JSON.stringify(attempt));
}

export async function loadDiagnostic(userId?: string): Promise<Attempt | CompletedAttempt | undefined> {
  const studentId = userId ?? await readGuestId();
  if (!studentId) return;
  const prefix = localKey(studentId);
  const draft = await AsyncStorage.getItem(prefix + ':draft');
  if (draft) return JSON.parse(draft);
  const latest = await AsyncStorage.getItem(prefix + ':latest');
  const record = latest && await AsyncStorage.getItem(prefix + ':' + latest);
  return record ? JSON.parse(record) : undefined;
}