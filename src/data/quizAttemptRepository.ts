import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CompletedQuiz, QuizAttempt, QuizRequest } from '../types/quiz';
import { readGuestId } from './diagnostic';
import { parseAttempt } from './learningQuiz';

export type QuizIdentity = { key: string; guest: boolean };

export async function readQuizIdentity(userId?: string): Promise<QuizIdentity> {
  if (userId) return { key: 'account:' + userId, guest: false };
  const guestId = await readGuestId();
  if (!guestId) throw new Error('No se encontró el progreso local de este invitado.');
  return { key: 'guest:' + guestId, guest: true };
}

const draftKey = (identity: QuizIdentity, request: QuizRequest) =>
  '@puntua/learning-quiz/v1/' + identity.key + '/draft/' + request.mode + '/' + (request.component ?? 'all') +
  (request.component && request.focus ? '/' + JSON.stringify([request.focus.subject, request.focus.block]) : '');

export async function readQuizDraft(identity: QuizIdentity, request: QuizRequest) {
  const value = await AsyncStorage.getItem(draftKey(identity, request));
  if (value === null) return null;
  const parsed: unknown = JSON.parse(value);
  return parseAttempt(parsed, request, identity.guest);
}

export function saveQuizDraft(identity: QuizIdentity, request: QuizRequest, attempt: QuizAttempt) {
  return AsyncStorage.setItem(draftKey(identity, request), JSON.stringify(attempt));
}

export async function archiveQuiz(identity: QuizIdentity, result: CompletedQuiz) {
  if (identity.guest) {
    await AsyncStorage.setItem('@puntua/learning-quiz/v1/' + identity.key + '/completed/' + result.id, JSON.stringify(result));
  }
  await AsyncStorage.removeItem(draftKey(identity, result.request));
}
