import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { oceanBlue, type ThemeColors, type ThemeMode } from './colors';
import { createThemePreference, defaultThemeMode, type ThemePreference } from './preference';

const preference = createThemePreference(AsyncStorage);
const ThemeContext = createContext<{
  mode: ThemeMode;
  selectedMode: ThemePreference;
  colors: ThemeColors;
  saveFailed: boolean;
  setMode: (mode: ThemePreference) => void;
} | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setSelectedMode] = useState<ThemePreference | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    void preference.load().then(stored => {
      if (active) setSelectedMode(stored);
    });
    return () => { active = false; };
  }, []);

  const setMode = useCallback((next: ThemePreference) => {
    const currentRevision = ++revision.current;
    setSelectedMode(next);
    setSaveFailed(false);
    void preference.save(next).catch(() => {
      if (revision.current === currentRevision) setSaveFailed(true);
    });
  }, []);

  const system = useColorScheme();
  const selectedMode = mode ?? defaultThemeMode;
  const current = selectedMode === 'system' ? (system === 'light' ? 'light' : 'dark') : selectedMode;
  const value = useMemo(() => ({ mode: current, selectedMode, colors: oceanBlue[current], saveFailed, setMode }),
    [current, selectedMode, saveFailed, setMode]);
  if (mode === null) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('PUNTUA requiere ThemeProvider');
  return theme;
}

export function themedStyles<T>(create: (colors: ThemeColors) => T) {
  const styles = { light: create(oceanBlue.light), dark: create(oceanBlue.dark) };
  return function useStyles() {
    return styles[useTheme().mode];
  };
}
