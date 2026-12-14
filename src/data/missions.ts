import { decodeEconomy } from './economyRepository';
import { client } from '../../lib/supabase';
import { chests, items, type ChestId, type ItemId } from './shopCatalog';

export type MissionReward =
  | { type: 'sucres'; quantity: number }
  | { type: 'item'; item: ItemId; quantity: number }
  | { type: 'chest'; item: ChestId | 'legend'; quantity: number };
export type EarnedMission = { title: string; reward: MissionReward };
export type ActiveMission = EarnedMission & {
  id: string; kind: 'daily' | 'weekly' | 'special'; metric: string; goal: number;
  progress: number; completed: boolean; claimable?: boolean; claimedAt?: string | null; components: Record<string, number>;
};
export type MissionState = {
  serverTime: string; dailyEnds: string; weeklyEnds: string;
  missions: ActiveMission[]; pendingRewards?: ActiveMission[]; lastSpecial: EarnedMission | null; specialRemaining: number;
  chests: { id: string; chest: ChestId | 'legend' }[];
  streak: { current: number; best: number; automatic: boolean; pending: boolean; protectors: number;
    lastStudy: string | null; protectedDays: number; protectedDates: string[] };
};

export async function fetchMissions(automatic?: boolean): Promise<MissionState> {
  const { data, error } = await client().rpc('learning_missions', { p_auto_protect: automatic ?? null });
  if (error) throw error;
  return data;
}

export function missionRewardLabel(reward: MissionReward) {
  if (reward.type === 'sucres') return reward.quantity + ' Sucres';
  if (reward.type === 'item') return reward.quantity + ' × ' + items[reward.item].short;
  return reward.quantity + ' × ' + (reward.item === 'legend' ? 'Cofre Leyenda' : chests[reward.item].title);
}


type ClaimResult = {
  assignment: string; transaction: string; claimedAt: string; reward: MissionReward;
  board: MissionState; wallet: ReturnType<typeof decodeEconomy>; chests: string[];
};

export async function claimMissionReward(assignment: string): Promise<ClaimResult> {
  const { data, error } = await client().rpc('claim_mission_reward', { p_assignment: assignment });
  if (error) throw error;
  return { ...data, wallet: decodeEconomy(JSON.stringify(data.wallet)) };
}
