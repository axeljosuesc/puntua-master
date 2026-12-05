import AsyncStorage from '@react-native-async-storage/async-storage';
import { client } from '../../lib/supabase';
import { readGuestId } from './diagnostic';
import { isKnowledgeArea, type KnowledgeArea } from './knowledgeAreas';

export type AreaSelection = { area: KnowledgeArea; source: 'guest' | 'profiles' | 'cache' };
type AreaLookup = AreaSelection | null;
type AreaIssue = 'connection' | 'configuration' | 'profile' | 'storage';

export class KnowledgeAreaError extends Error {
  constructor(readonly kind: AreaIssue, message: string) {
    super(message);
  }
}

function databaseError(code: string, status: number) {
  if (code === '42703' || code === 'PGRST204') {
    return new KnowledgeAreaError('configuration', 'Falta instalar la columna del área de conocimiento en Supabase.');
  }
  if (code === '42501' || status === 401 || status === 403) {
    return new KnowledgeAreaError('configuration', 'La sesión no tiene permiso para acceder al área de este perfil.');
  }
  return new KnowledgeAreaError('configuration', 'Supabase no pudo procesar el área de conocimiento. Vuelve a intentarlo.');
}

function key(kind: 'guest' | 'account', id: string) {
  return `puntua:knowledge-area:v1:${kind}:${id}`;
}

async function readStored(storageKey: string) {
  const area = await AsyncStorage.getItem(storageKey);
  return isKnowledgeArea(area) ? area : null;
}

async function guestStorageKey() {
  const id = await readGuestId();
  if (!id?.startsWith('guest-')) throw new KnowledgeAreaError('storage', 'No se encontró el identificador del diagnóstico de invitado.');
  return key('guest', id);
}

async function syncMetadata(id: string, area: KnowledgeArea) {
  try {
    const auth = client().auth;
    const { data } = await auth.getSession();
    if (data.session?.user.id !== id || data.session.user.user_metadata.knowledge_area === area) return;
    await auth.updateUser({ data: { knowledge_area: area } });
  } catch {
    // Reintentar en la próxima lectura de profiles.
  }
}

export async function loadKnowledgeArea(id?: string): Promise<AreaLookup> {
  if (!id) {
    const area = await readStored(await guestStorageKey());
    return area ? { area, source: 'guest' } : null;
  }

  const storageKey = key('account', id);
  const lookup = await client().from('profiles').select('knowledge_area').eq('id', id).maybeSingle()
    .then(result => result, () => null);
  if (!lookup || lookup.status === 0) {
    const area = await readStored(storageKey);
    if (area) return { area, source: 'cache' };
    throw new KnowledgeAreaError('connection', 'No pudimos conectar con Supabase para comprobar tu área. Vuelve a intentarlo.');
  }

  const { data, error } = lookup;
  if (error) throw databaseError(error.code, lookup.status);
  if (!data) throw new KnowledgeAreaError('profile', 'No se encontró un perfil accesible para esta cuenta. Si el problema continúa, solicita una revisión de tu perfil.');
  if (data.knowledge_area === null) {
    await AsyncStorage.removeItem(storageKey).catch(() => {});
    return null;
  }

  const area = data.knowledge_area;
  if (!isKnowledgeArea(area)) {
    throw new KnowledgeAreaError('configuration', 'El área guardada en el perfil no es válida. Solicita una revisión de tu perfil.');
  }
  await AsyncStorage.setItem(storageKey, area).catch(() => {});
  void syncMetadata(id, area);
  return { area, source: 'profiles' };
}

export async function saveKnowledgeArea(id: string | undefined, area: KnowledgeArea): Promise<AreaSelection> {
  if (!id) {
    await AsyncStorage.setItem(await guestStorageKey(), area);
    return { area, source: 'guest' };
  }

  const { data, error, status } = await client().from('profiles').update({ knowledge_area: area })
    .eq('id', id).select('id, knowledge_area').maybeSingle();
  if (status === 0) {
    throw new KnowledgeAreaError('connection', 'No pudimos confirmar el guardado por falta de conexión. Vuelve a intentarlo con la misma selección.');
  }
  if (error) throw databaseError(error.code, status);
  if (data?.id !== id || data.knowledge_area !== area) {
    throw new Error('No se pudo confirmar el guardado en tu perfil. Conservamos tu selección en esta pantalla para que puedas reintentar.');
  }
  await AsyncStorage.setItem(key('account', id), area).catch(() => {});
  void syncMetadata(id, area);
  return { area, source: 'profiles' };
}
