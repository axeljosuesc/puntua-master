import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../lib/supabase';
import { rankFor, readGuestId } from './diagnostic';
import { ranks, subjects } from './puntuaVisualMock';
import type { Account, Diagnostic, ProfileView, Rank, Result } from '../types/puntuaVisual';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

export function rankForResult(percentage: number): Rank {
  return ranks[rankFor(percentage)];
}

function parseDiagnostic(raw: unknown, source: Diagnostic['source']): Diagnostic | null {
  if (!isRecord(raw)) return null;
  const local = source === 'local';
  const completedAt = local ? raw.completedAt : raw.completed_at;
  const values = local && isRecord(raw.summary) ? raw.summary.results : raw.component_results;
  if (!isValidDate(completedAt)) return null;

  const results: Result[] = [];
  for (const { id } of subjects) {
    const value: unknown = local && Array.isArray(values)
      ? values.find((row: unknown) => isRecord(row) && row.componentId === id)
      : isRecord(values) ? values[id] : null;
    if (!isRecord(value)) return null;
    const correct = local ? value.correct : value.correct_answers;
    const total = local ? 3 : value.total_questions;
    if (typeof correct !== 'number' || typeof total !== 'number'
      || !Number.isInteger(correct) || !Number.isInteger(total)
      || total <= 0 || correct < 0 || correct > total) return null;

    results.push({ subject: id, correct, total, percentage: Math.round(100 * correct / total) });
  }
  return { results, source, completedAt };
}

export function baseProfile(account?: Account): ProfileView {
  return {
    name: account?.name?.trim() || (account ? 'Estudiante' : 'Estudiante invitado'),
    email: account?.email,
    createdAt: account?.createdAt,
    guest: !account,
    diagnostic: null,
  };
}

async function readLocalDiagnostic(userId?: string): Promise<Diagnostic | null> {
  const id = userId ?? await readGuestId();
  if (!id || (!userId && !id.startsWith('guest-'))) return null;
  const prefix = `puntua:diagnostic:v1:${id}`;
  const latest = await AsyncStorage.getItem(`${prefix}:latest`);
  if (!latest) return null;

  const raw = await AsyncStorage.getItem(`${prefix}:${latest}`);
  if (!raw) return null;
  const stored: unknown = JSON.parse(raw);
  if (!isRecord(stored) || stored.studentId !== id || stored.id !== latest) return null;

  return parseDiagnostic(stored, 'local');
}

export async function loadProfileDiagnostic(userId?: string): Promise<Pick<ProfileView, 'diagnostic' | 'notice'>> {
  const local = readLocalDiagnostic(userId).then(
    diagnostic => ({ diagnostic }),
    () => ({ diagnostic: null, notice: 'No se pudo leer el diagnóstico local.' }),
  );
  if (!userId || !supabase) return local;

  const [attempt, fallback] = await Promise.all([
    supabase.from('diagnostic_attempts').select('id, completed_at, component_results').eq('user_id', userId)
      .order('completed_at', { ascending: false }).order('id', { ascending: false }).limit(1).maybeSingle(),
    local,
  ]);
  if (attempt.error) return { ...fallback, notice: 'No se pudo consultar el diagnóstico remoto.' };
  if (!attempt.data) {
    return { diagnostic: null, notice: fallback.diagnostic ? 'No hay diagnóstico confirmado en la nube.' : undefined };
  }

  const diagnostic = parseDiagnostic(attempt.data, 'cloud');
  return diagnostic ? { diagnostic } : { ...fallback, notice: 'El formato del diagnóstico remoto no se pudo leer.' };
}

export async function loadProfile(account?: Account): Promise<ProfileView> {
  const result = loadProfileDiagnostic(account?.id);
  const base = baseProfile(account);
  if (!account || !supabase) return { ...base, ...await result };

  const [profile, academic] = await Promise.all([
    supabase.from('profiles').select('full_name, created_at').eq('id', account.id).maybeSingle(),
    result,
  ]);
  return {
    ...base,
    ...academic,
    name: profile.data?.full_name?.trim() || base.name,
    createdAt: isValidDate(account.createdAt) ? account.createdAt : profile.data?.created_at,
  };
}
