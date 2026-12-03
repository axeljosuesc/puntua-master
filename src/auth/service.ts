import { client } from '../../lib/supabase';
export const auth = () => client().auth;
export type Purpose = 'email' | 'recovery';
export const recoveryKey = 'puntua:recovery:v1';
const deadlines = new Map<string, number>();
export function remaining(email: string, purpose: Purpose) {
  return Math.max(0, Math.ceil(((deadlines.get(purpose + email) ?? 0) - Date.now()) / 1000));
}
export function cooldown(email: string, purpose: Purpose) {
  deadlines.set(purpose + email, Date.now() + 60000);
}
export function limited(e: unknown) {
  return !!e && typeof e === 'object' && ('status' in e && e.status === 429 ||
    'code' in e && ['over_email_send_rate_limit','over_request_rate_limit'].includes(String(e.code)));
}
export async function sendCode(email: string, purpose: Purpose) {
  if (remaining(email, purpose)) throw new Error('Espera antes de solicitar otro código.');
  cooldown(email, purpose);
  const { error } = purpose === 'email' ? await auth().resend({type:'signup',email})
    : await auth().resetPasswordForEmail(email);
  if (error) throw error;
}
export async function verify(email: string, token: string, type: Purpose) {
  const {data,error} = await auth().verifyOtp({email,token,type});
  if (error) throw error;
  if (!data.session) throw new Error('No se pudo establecer la sesión.');
  return data.session;
}

export const signIn = (email: string, password: string) =>
  auth().signInWithPassword({email,password});
export const register = (email: string, password: string, name: string) =>
  auth().signUp({email,password,options:{data:{full_name:name}}});
export const changePassword = (password: string) => auth().updateUser({password});
export const closeSession = () => auth().signOut();
