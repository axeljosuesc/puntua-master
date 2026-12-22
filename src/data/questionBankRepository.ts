import { supabase } from '../../lib/supabase';
import type { QuizAttempt, QuizRequest } from '../types/quiz';
import { components } from './diagnosticComponents';
import { isLearningComponent, parseAttempt, parseGrade } from './learningQuiz';

type BankError = { code?: string; details?: string; message: string };

function bankFailure(error: BankError, status: number) {
  if (error.code === 'PT422') {
    const ids = (error.details ?? '').split(',').filter(isLearningComponent);
    const names = components.filter(component => isLearningComponent(component.id) && ids.includes(component.id))
      .map(component => component.label);
    return new Error(names.length ? 'Aún no hay suficientes preguntas disponibles de: ' + names.join(', ') + '.'
      : 'Aún no hay suficientes preguntas para esta evaluación.');
  }
  if (error.code === 'PGRST202' || status === 404) return new Error('El banco de preguntas todavía no está habilitado para el Libro.');
  if (error.code === '42501' || status === 401 || status === 403) return new Error('No tienes acceso a esta evaluación. Comprueba tu sesión o vuelve al Libro.');
  if (status === 0) return new Error('No hay conexión con el banco. Revisa tu conexión y vuelve a intentarlo.');
  return new Error('El banco no pudo completar la operación. Vuelve a intentarlo.');
}

export async function startQuiz(request: QuizRequest, guest: boolean, booster = 1) {
  if (!supabase) throw new Error('Supabase no está configurado en esta instalación.');
  const args = { ...(!guest && { p_booster: booster }), p_mode: request.mode, p_component: request.component };
  let { data, error, status } = await supabase.rpc(guest ? 'start_learning_quiz_v2' : 'resume_learning_quiz_v2', args);
  if (error?.code === 'PGRST202' && request.component !== 'abstract') {
    ({ data, error, status } = await supabase.rpc(guest ? 'start_learning_quiz' : 'resume_learning_quiz', args));
  }
  if (error) throw bankFailure(error, status);
  return parseAttempt(data, request, guest);
}

export async function quizStep(attempt: QuizAttempt, request: QuizRequest, question: string,
  action: 'answer' | 'fifty_fifty' | 'skip_question' | 'restore', option?: string) {
  if (!supabase) throw new Error('Sin conexión con Supabase.');
  const { data, error } = await supabase.rpc('confirm_learning_answer', {
    p_id: attempt.id, p_guest_token: attempt.guestToken, p_question: question, p_action: action, p_option: option ?? null,
  });
  if (error) throw new Error(error.message);
  return { ...parseAttempt(data, request, !!attempt.guestToken), feedbackMode: true };
}

export async function abandonQuiz(id: string) {
  if (!supabase) throw new Error('Sin conexión con Supabase.');
  const { error } = await supabase.rpc('abandon_learning_quiz', { p_id: id });
  if (error) throw new Error(error.message);
}

export async function finishQuiz(attempt: QuizAttempt) {
  if (!supabase) throw new Error('Supabase no está configurado en esta instalación.');
  const { data, error, status } = await supabase.rpc('finish_learning_quiz', {
    p_attempt: attempt.id, p_guest_token: attempt.guestToken, p_answers: attempt.answers,
  });
  if (error) throw bankFailure(error, status);
  return parseGrade(data, attempt);
}
