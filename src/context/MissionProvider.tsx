import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { claimMissionReward, fetchMissions, type MissionState } from '../data/missions';
import { useEconomy } from './EconomyProvider';

const Context = createContext<{
  state?: MissionState; syncedAt: number; failed: boolean; busy: boolean;
  refresh: (automatic?: boolean) => Promise<void>;
  claim: (id: string) => ReturnType<typeof claimMissionReward>;
}>({ syncedAt: 0, failed: false, busy: false, refresh: async () => {}, claim: async () => { throw new Error('Se requiere una cuenta'); } });

export function MissionProvider({ userId, children }: { userId?: string; children: ReactNode }) {
  const { retry, applyWallet } = useEconomy();
  const retryWallet = useRef(retry);
  const [snapshot, setSnapshot] = useState<{ state: MissionState; syncedAt: number }>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const alive = useRef(false);
  const queue = useRef(Promise.resolve());
  useEffect(() => { retryWallet.current = retry; }, [retry]);
  const refresh = useCallback((automatic?: boolean) => {
    if (!userId) return Promise.resolve();
    const request = queue.current.then(async () => {
      if (!alive.current) return;
      setBusy(true);
      try {
        const state = await fetchMissions(automatic);
        if (!alive.current) return;
        setSnapshot({ state, syncedAt: performance.now() });
        setFailed(false);
        retryWallet.current();
      } catch {
        if (alive.current) setFailed(true);
      } finally {
        if (alive.current) setBusy(false);
      }
    });
    queue.current = request;
    return request;
  }, [userId]);
  function claim(id: string) {
    const request = queue.current.then(async () => {
      if (!alive.current || !userId) throw new Error('Se requiere una cuenta');
      const receipt = await claimMissionReward(id);
      if (!alive.current) throw new Error('La sesión cambió');
      applyWallet(receipt.wallet);
      setSnapshot({ state: receipt.board, syncedAt: performance.now() });
      setFailed(false);
      return receipt;
    });
    queue.current = request.then(() => {}, () => {});
    return request;
  }
  useEffect(() => {
    alive.current = true;
    void refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => { alive.current = false; subscription.remove(); };
  }, [refresh]);
  useEffect(() => {
    if (!userId || !snapshot) return;
    const { state, syncedAt } = snapshot;
    const ends = Math.min(Date.parse(state.dailyEnds), Date.parse(state.weeklyEnds));
    const remaining = ends - Date.parse(state.serverTime) - (performance.now() - syncedAt);
    if (remaining <= 0) {
      const retry = setInterval(() => void refresh(), 60_000);
      return () => clearInterval(retry);
    }
    const timer = setTimeout(() => void refresh(), remaining + 300);
    return () => clearTimeout(timer);
  }, [userId, snapshot, refresh, failed]);
  return <Context.Provider value={{ state: snapshot?.state, syncedAt: snapshot?.syncedAt ?? 0, failed, busy, refresh, claim }}>
    {children}
  </Context.Provider>;
}

export const useMissions = () => useContext(Context);
