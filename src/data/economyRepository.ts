import { drawRewards } from './chestRewards';
import { chestIds, chests, itemIds, type ChestId, type ItemId } from './shopCatalog';

export type EconomyIdentity = `account:${string}` | `guest:${string}`;
export type Inventory = Record<ItemId, number>;
export type Opening = Readonly<{ id: string; chest: ChestId; rewards: readonly ItemId[] }>;
export type Economy = Readonly<{ balance: number; inventory: Readonly<Inventory>; revision: number; pending: Opening | null }>;

type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

export function emptyInventory(): Inventory {
  return { fifty_fifty: 0, skip_question: 0, streak_protection: 0, xp_boost_2: 0, xp_boost_3: 0 };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isItem(value: unknown): value is ItemId {
  return itemIds.some(item => item === value);
}

function isChest(value: unknown): value is ChestId {
  return chestIds.some(chest => chest === value);
}

export function decodeEconomy(raw: string): Economy {
  const invalid = () => new Error('No se pudo leer la economía guardada.');
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value) || !isCount(value.balance) || !isCount(value.revision) || !isRecord(value.inventory)) {
    throw invalid();
  }
  const inventory = emptyInventory();
  for (const item of itemIds) {
    const count = value.inventory[item];
    if (!isCount(count)) throw invalid();
    inventory[item] = count;
  }
  const pending = value.pending;
  if (pending === null) return { balance: value.balance, inventory, revision: value.revision, pending };
  if (!isRecord(pending) || typeof pending.id !== 'string' || !isChest(pending.chest)) throw invalid();
  const { chest, rewards } = pending;
  if (!Array.isArray(rewards) || rewards.length !== chests[chest].count
    || !rewards.every((item: unknown): item is ItemId => isItem(item) && chests[chest].weights[item] > 0)) {
    throw invalid();
  }
  return { balance: value.balance, inventory, revision: value.revision, pending: { id: pending.id, chest, rewards } };
}

export class EconomyError extends Error {
  constructor(readonly code: 'insufficient' | 'pending', message: string) {
    super(message);
  }
}

export function createEconomyRepository(storage: Storage, random: () => number = Math.random) {
  const listeners = new Map<EconomyIdentity, Set<(state: Economy) => void>>();
  let tail: Promise<unknown> = Promise.resolve();
  const key = (identity: EconomyIdentity) => `puntua:economy:v1:${identity}`;

  function run<T>(operation: () => Promise<T>) {
    const task = tail.then(operation);
    tail = task.catch(() => {});
    return task;
  }

  async function read(identity: EconomyIdentity): Promise<Economy> {
    const raw = await storage.getItem(key(identity));
    return raw === null ? { balance: 1000, inventory: emptyInventory(), revision: 0, pending: null } : decodeEconomy(raw);
  }

  async function write(identity: EconomyIdentity, state: Economy) {
    await storage.setItem(key(identity), JSON.stringify(state));
    listeners.get(identity)?.forEach(listener => listener(state));
    return state;
  }

  return {
    load: (identity: EconomyIdentity) => run(() => read(identity)),
    subscribe(identity: EconomyIdentity, listener: (state: Economy) => void) {
      const subscribers = listeners.get(identity) ?? new Set();
      listeners.set(identity, subscribers);
      subscribers.add(listener);
      return () => {
        subscribers.delete(listener);
        if (!subscribers.size) listeners.delete(identity);
      };
    },
    buy(identity: EconomyIdentity, chest: ChestId) {
      return run(async () => {
        const state = await read(identity);
        const { price } = chests[chest];
        if (state.balance < price) throw new EconomyError('insufficient', 'No tienes suficientes Sucres.');
        if (state.pending) throw new EconomyError('pending', 'Retoma la apertura pendiente antes de comprar otro cofre.');
        const rewards = drawRewards(chest, random);
        const inventory = { ...state.inventory };
        for (const item of rewards) inventory[item] += 1;
        const revision = state.revision + 1;
        return write(identity, {
          balance: state.balance - price, inventory, revision,
          pending: { id: `${identity}:${revision}`, chest, rewards },
        });
      });
    },
    finish(identity: EconomyIdentity, openingId: string) {
      return run(async () => {
        const state = await read(identity);
        if (state.pending?.id !== openingId) return state;
        return write(identity, { ...state, pending: null });
      });
    },
  };
}
