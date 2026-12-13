import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readGuestId } from '../data/diagnostic';
import { createEconomyRepository, type Economy, type EconomyIdentity } from '../data/economyRepository';
import { openChest, purchaseChest, restoreWallet } from '../data/remoteEconomy';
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
      if (!userId) unsubscribe = repository.subscribe(key, setState);
      const saved = userId ? await restoreWallet(userId) : await repository.load(key);
      if (active) {
        setState(current => current && current.revision > saved.revision ? current : saved);
        setIdentity(key);
      }
    }
    void restore().catch(() => { if (active) setFailed(true); });
    return () => { active = false; unsubscribe?.(); };
  }, [userId, attempt]);

  async function sync(request: Promise<Economy>) {
    const next = await request;
    setState(current => current && current.revision > next.revision ? current : next);
    return next;
  }

  return (
    <Context.Provider value={{
      state, failed,
      retry: () => { setFailed(false); setAttempt(value => value + 1); },
      buy: chest => userId && state ? sync(purchaseChest(chest, state.revision)) : identity ? repository.buy(identity, chest) : Promise.reject(new Error('Saldo no disponible')),
      finish: id => userId ? sync(openChest(id)) : identity ? repository.finish(identity, id) : Promise.reject(new Error('Saldo no disponible')),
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
