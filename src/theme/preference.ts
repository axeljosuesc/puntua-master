import type { ThemeMode } from './colors';

export type ThemePreference = ThemeMode | 'system';
export const themePreferenceKey = 'puntua.theme.preference';
export const defaultThemeMode: ThemeMode = 'dark';

type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

export function createThemePreference(storage: Storage) {
  let queue = Promise.resolve();
  return {
    async load(): Promise<ThemePreference> {
      try {
        const stored = await storage.getItem(themePreferenceKey);
        return stored === 'system' || stored === 'light' || stored === 'dark' ? stored : defaultThemeMode;
      } catch {
        return defaultThemeMode;
      }
    },
    save(mode: ThemePreference) {
      const write = queue.then(() => storage.setItem(themePreferenceKey, mode));
      queue = write.catch(() => {});
      return write;
    },
  };
}
