import AsyncStorage from '@react-native-async-storage/async-storage';
import { client } from '../../lib/supabase';

export async function diagnosticDestination(userId: string): Promise<'Home' | 'Diagnostic'> {
  try {
    const {data,error} = await client().from('diagnostic_attempts')
      .select('id').eq('user_id',userId).limit(1);
    if (error || !data) throw error ?? new Error('Sin respuesta');
    return data.length ? 'Home' : 'Diagnostic';
  } catch {
    const prefix = 'puntua:diagnostic:v1:' + userId;
    const latest = await AsyncStorage.getItem(prefix + ':latest');
    const record = latest && await AsyncStorage.getItem(prefix + ':' + latest);
    if (record) {
      const attempt = JSON.parse(record);
      if (attempt.studentId === userId && attempt.completedAt) return 'Home';
    }
    const draft = await AsyncStorage.getItem(prefix + ':draft');
    if (draft && JSON.parse(draft).studentId === userId) return 'Diagnostic';
    throw new Error('No se pudo consultar tu progreso.');
  }
}
