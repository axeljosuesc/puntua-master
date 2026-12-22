import { optionIds, type CompletedQuiz, type LearningComponent, type OptionId, type QuizAttempt,
  type QuizGrade, type QuizQuestion, type QuizRequest } from '../types/quiz';

export const questionCount = 12;

export const formatQuizGrade = (correct: number, total: number) => (10 * correct / total).toFixed(2).replace('.', ',');
export const learningComponents = ['math', 'language', 'social', 'science'] as const;
const allLearningComponents = [...learningComponents, 'abstract'] as const;

export function isLearningComponent(value: unknown): value is LearningComponent {
  return allLearningComponents.some(component => component === value);
}

export function isOptionId(value: unknown): value is OptionId {
  return optionIds.some(id => id === value);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const nonEmpty = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const nullableText = (value: unknown) => value === null || typeof value === 'string';
const validDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));

const media = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 12 && v.every(path => typeof path === 'string' && /^[a-f0-9]{64}\.(png|jpg|webp)$/.test(path));
const optionalMedia = (v: unknown) => v === undefined || media(v);

function isQuestion(value: unknown): value is QuizQuestion {
  return isRecord(value) && typeof value.id === 'string' && /^[1-9][0-9]*$/.test(value.id)
    && isLearningComponent(value.component) && typeof value.prompt === 'string' && (nonEmpty(value.prompt) || (media(value.images) && value.images.length > 0)) && optionalMedia(value.images)
    && nullableText(value.subject) && nullableText(value.block) && nullableText(value.difficulty)
    && (value.level === null || Number.isSafeInteger(value.level))
    && (value.imageUrl === null || (typeof value.imageUrl === 'string' && !value.imageUrl.trim()))
    && Array.isArray(value.options) && value.options.length === optionIds.length
    && optionIds.every(id => value.options instanceof Array
      && value.options.some(option => isRecord(option) && option.id === id && typeof option.text === 'string' && optionalMedia(option.images) && (nonEmpty(option.text) || (media(option.images) && option.images.length > 0))));
}

export function parseAttempt(value: unknown, request: QuizRequest, guest: boolean): QuizAttempt {
  if (!isRecord(value) || typeof value.id !== 'string' || !uuid.test(value.id)
    || !validDate(value.startedAt)
    || (guest ? typeof value.guestToken !== 'string' || !uuid.test(value.guestToken) : value.guestToken !== null)
    || !Array.isArray(value.questions) || ![questionCount, 15].includes(value.questions.length) || !value.questions.every(isQuestion)) {
    throw new Error('El banco devolvió una evaluación inválida.');
  }
  const questions = value.questions;
  const included = questions.length === 15 ? allLearningComponents : learningComponents;
  const validDistribution = request.mode === 'general'
    ? included.every(component => questions.filter(question => question.component === component).length === 3)
    : questions.length === questionCount && questions.every(question => question.component === request.component);
  if (!validDistribution || new Set(questions.map(question => question.id)).size !== questions.length) {
    throw new Error('El banco devolvió preguntas repetidas o de un componente incorrecto.');
  }
  const answers: QuizAttempt['answers'] = {};
  const saved = value.answers;
  if (saved !== undefined) {
    if (!isRecord(saved)) throw new Error('El borrador de la evaluación contiene respuestas inválidas.');
    for (const question of questions.slice(0, Object.keys(saved).length)) {
      const answer = saved[question.id];
      if (!isOptionId(answer)) throw new Error('El borrador de la evaluación contiene respuestas inválidas.');
      answers[question.id] = answer;
    }
    if (Object.keys(answers).length !== Object.keys(saved).length) {
      throw new Error('El borrador de la evaluación contiene respuestas inválidas.');
    }
  }
  return { id: value.id, guestToken: typeof value.guestToken === 'string' ? value.guestToken : null,
    ...(typeof value.booster === 'number' && { booster: value.booster }),
    ...(isRecord(value.assistance) && { assistance: value.assistance as QuizAttempt['assistance'] }),
    ...(isRecord(value.feedback) && typeof value.feedback.question === 'string'
      && isOptionId(value.feedback.correct) && answers[value.feedback.question]
      && { feedback: { question: value.feedback.question, correct: value.feedback.correct } }),
    ...(typeof value.seen === 'number' && Number.isInteger(value.seen) && value.seen >= 0
      && value.seen <= Object.keys(answers).length && { seen: value.seen }),
    ...(value.feedbackMode === true && { feedbackMode: true }),
    startedAt: value.startedAt, questions, answers };
}

export function parseGrade(value: unknown, attempt: QuizAttempt): QuizGrade {
  if (!isRecord(value) || !validDate(value.completedAt) || typeof value.durationSeconds !== 'number'
    || !Number.isSafeInteger(value.durationSeconds) || value.durationSeconds < 0 || !isRecord(value.correctOptions)) {
    throw new Error('El servidor devolvió una calificación inválida.');
  }
  const correctOptions: QuizGrade['correctOptions'] = {};
  for (const question of attempt.questions) {
    const answer = value.correctOptions[question.id];
    if (!isOptionId(answer)) throw new Error('El servidor devolvió una calificación incompleta.');
    correctOptions[question.id] = answer;
  }
  return { ...(Array.isArray(value.missionRewards) && { missionRewards: value.missionRewards }), ...(isRecord(value.progression) && { progression: value.progression as QuizGrade['progression'] }), completedAt: value.completedAt, durationSeconds: value.durationSeconds, correctOptions };
}

const percentage = (correct: number, total: number) => Math.round(correct / total * 100);

export function completedQuiz(attempt: QuizAttempt, request: QuizRequest, grade: QuizGrade): CompletedQuiz {
  const { id, questions, answers, startedAt } = attempt;
  const totals = new Map<LearningComponent, { total: number; correct: number }>();
  let correct = 0;
  for (const question of questions) {
    const counts = totals.get(question.component) ?? { total: 0, correct: 0 };
    const point = Number(answers[question.id] === grade.correctOptions[question.id]);
    counts.total += 1;
    counts.correct += point;
    correct += point;
    totals.set(question.component, counts);
  }
  const components = allLearningComponents.flatMap(component => {
    const counts = totals.get(component);
    return counts ? [{ component, ...counts, percentage: percentage(counts.correct, counts.total) }] : [];
  });
  return { id, request, startedAt, questions, answers, ...grade, total: questions.length, correct,
    incorrect: questions.length - correct, percentage: percentage(correct, questions.length), components, status: 'completed' };
}
