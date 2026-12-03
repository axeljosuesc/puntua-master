import React, {createContext,useContext,useEffect,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../../lib/supabase';
import {recoveryKey} from './service';

function useSessionState() {
  const [session,setSession] = useState<Session|null>(null);
  const [ready,setReady] = useState(false);
  const [guest,setGuest] = useState(false);
  const [checking,setChecking] = useState(false);
  const [recovery,setRecovery] = useState(false);
  useEffect(() => {
    let active = true;
    let revision = 0;
    const listener = supabase?.auth.onAuthStateChange((_event,next) => {
      revision++;
      if (active) setSession(next);
    });
    const initial = revision;
    async function restore() {
      if (!supabase) return;
      const marker = await AsyncStorage.getItem(recoveryKey);
      const {data,error} = await supabase.auth.getSession();
      if (!active || error) return;
      if (marker && data.session) {
        if (marker === data.session.user.id) setRecovery(true);
        else {
          const result = await supabase.auth.signOut({scope:'local'});
          if (result.error) return;
        }
      } else if (marker) await AsyncStorage.removeItem(recoveryKey);
      if (!active) return;
      if (initial === revision && (!marker || marker === data.session?.user.id)) setSession(data.session);
      setReady(true);
    }
    void restore().catch(() => {});
    return () => {active=false; listener?.data.subscription.unsubscribe();};
  },[]);
  return {session: ready && !guest && !checking ? session : null, recovery: ready && !guest && recovery,
    setGuest,setChecking,setRecovery,setReady};
}
const Context = createContext<ReturnType<typeof useSessionState>|null>(null);
export function AuthProvider({children}: React.PropsWithChildren) {
  const value = useSessionState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth() {
  const value = useContext(Context);
  if (!value) throw new Error('Falta AuthProvider');
  return value;
}
