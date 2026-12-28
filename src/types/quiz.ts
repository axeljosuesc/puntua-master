import type { EarnedMission } from '../data/missions';
import type { RankName, SubjectId } from './puntuaVisual';

export const quizModes = { general: 'Simulacro General', specialty: 'Especialidad', weakness: 'Mi punto débil' } as const;
export type LearningComponent = Exclude<SubjectId, 'abstract'>;
export type QuizRequest = { mode: 'general'; component: null }
  | { mode: 'specialty' | 'weakness'; component: LearningComponent; focus?: { subject: string; block: string } };
export function quizTitle(request: QuizRequest) {
  const focus = request.component ? request.focus : undefined;
  return focus?.block || focus?.subject || quizModes[request.mode];
}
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
export type QuizRewards = { positive: number; negative: number; net: number; sucres: number; assisted: number;
  changes: Partial<Record<LearningComponent, [number, number]>> };
export type QuizAttempt = {
  id: string;
  booster?: number;
  feedback?: { question: string; correct: OptionId };
  seen?: number;
  feedbackMode?: boolean;
  assistance?: Record<string, { item: 'fifty_fifty' | 'skip_question'; hidden: OptionId[] }>;
  guestToken: string | null;
  startedAt: string;
  questions: QuizQuestion[];
  answers: Record<string, OptionId>;
};
export type QuizGrade = { missionRewards?: EarnedMission[]; progression?: QuizRewards; completedAt: string; durationSeconds: number; correctOptions: Record<string, OptionId> };
export type CompletedQuiz = {
  missionRewards?: EarnedMission[];
  generalRankChange?: { before: RankName; after: RankName };
  progression?: QuizRewards;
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
