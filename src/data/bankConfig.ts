import { createContext, useContext } from 'react';
import { supabase } from '../../lib/supabase';

export type BankConfig = { abstractEnabled: boolean; generalFive: boolean };
export const defaultBankConfig: BankConfig = { abstractEnabled: false, generalFive: false };
export const BankConfigContext = createContext(defaultBankConfig);
export const useBankConfig = () => useContext(BankConfigContext);

export async function loadBankConfig(): Promise<BankConfig> {
  if (!supabase) return defaultBankConfig;
  const { data, error } = await supabase.rpc('learning_bank_config');
  if (error || !data) return defaultBankConfig;
  const abstractEnabled = data.abstractEnabled === true;
  return { abstractEnabled, generalFive: abstractEnabled && data.generalFive === true };
}
