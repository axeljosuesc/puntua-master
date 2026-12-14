import AsyncStorage from '@react-native-async-storage/async-storage';
import { client } from '../../lib/supabase';
import { decodeEconomy } from './economyRepository';
import type { ChestId } from './shopCatalog';

async function walletCall(name: string, args?: Record<string, unknown>) {
  const { data, error } = await client().rpc(name, args);
  if (error) throw new Error(error.message);
  return decodeEconomy(JSON.stringify(data));
}

export async function restoreWallet(userId: string) {
  const key = `puntua:economy:v1:account:${userId}`;
  const old = await AsyncStorage.getItem(key);
  if (old !== null && await AsyncStorage.getItem(`${key}:backup`) === null) {
    await AsyncStorage.setItem(`${key}:backup`, old);
  }
  return walletCall('learning_wallet');
}

export const purchaseChest = (chest: ChestId, revision: number) =>
  walletCall('buy_learning_chest', { p_chest: chest, p_revision: revision });
export const openChest = (id: string) => walletCall('open_learning_chest', { p_id: id });


export const openMissionChest = (id: string) => walletCall('open_mission_chest', { p_id: id });
