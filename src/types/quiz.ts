import type { SubjectId } from './puntuaVisual';

export const quizModes = { general: 'Simulacro General', specialty: 'Especialidad', weakness: 'Mi punto débil' } as const;
export type LearningComponent = Exclude<SubjectId, 'abstract'>;
export type QuizRequest = { mode: 'general'; component: null }
  | { mode: 'specialty' | 'weakness'; component: LearningComponent };
export const optionIds = ['A', 'B', 'C', 'D'] as const;
export type OptionId = typeof optionIds[number];
export type QuizOption = { id: OptionId; text: string };
export type QuizQuestion = {
  id: string;
  component: LearningComponent;
  subject: string | null;
  block: string | null;
  difficulty: string | null;
  level: number | null;
  imageUrl: string | null;
  prompt: string;
  options: QuizOption[];
};
export type QuizAttempt = {
  id: string;
  guestToken: string | null;
  startedAt: string;
  questions: QuizQuestion[];
  answers: Record<string, OptionId>;
};
export type QuizGrade = { completedAt: string; durationSeconds: number; correctOptions: Record<string, OptionId> };
export type CompletedQuiz = {
  id: string;
  request: QuizRequest;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  questions: QuizQuestion[];
  answers: Record<string, OptionId>;
  correctOptions: Record<string, OptionId>;
  total: number;
  correct: number;
  incorrect: number;
  percentage: number;
  components: { component: LearningComponent; total: number; correct: number; percentage: number }[];
  status: 'completed';
};
