import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readGuestId } from '../data/diagnostic';
import { createEconomyRepository, type Economy, type EconomyIdentity } from '../data/economyRepository';
import type { ChestId } from '../data/shopCatalog';

const repository = createEconomyRepository(AsyncStorage);
const Context = createContext<{
  state: Economy | null;
  failed: boolean;
  retry: () => void;
  buy: (chest: ChestId) => Promise<Economy>;
  finish: (id: string) => Promise<Economy>;
} | null>(null);

export function EconomyProvider({ userId, children }: { userId?: string; children: ReactNode }) {
  const [identity, setIdentity] = useState<EconomyIdentity>();
  const [state, setState] = useState<Economy | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    async function restore() {
      const guest = userId ? undefined : await readGuestId();
      const key: EconomyIdentity | undefined = userId ? `account:${userId}`
        : guest?.startsWith('guest-') ? `guest:${guest}` : undefined;
      if (!key) throw new Error('Identidad de invitado no disponible');
      if (!active) return;
      unsubscribe = repository.subscribe(key, setState);
      const saved = await repository.load(key);
      if (active) {
        setState(saved);
        setIdentity(key);
      }
    }
    void restore().catch(() => { if (active) setFailed(true); });
    return () => { active = false; unsubscribe?.(); };
  }, [userId, attempt]);

  return (
    <Context.Provider value={{
      state, failed,
      retry: () => { setFailed(false); setAttempt(value => value + 1); },
      buy: chest => identity ? repository.buy(identity, chest) : Promise.reject(new Error('Saldo no disponible')),
      finish: id => identity ? repository.finish(identity, id) : Promise.reject(new Error('Saldo no disponible')),
    }}>
      {children}
    </Context.Provider>
  );
}

export function useEconomy() {
  const economy = useContext(Context);
  if (!economy) throw new Error('Falta EconomyProvider');
  return economy;
}
