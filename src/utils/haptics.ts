import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

const key = 'puntua:haptics';
const preference = AsyncStorage.getItem(key).then(value => value !== 'off', () => true);
let override: boolean | undefined;
let write = Promise.resolve();
let lastTap = -Infinity;
const played = new Set<string>();

export async function getHapticsEnabled() {
  const saved = await preference;
  return override ?? saved;
}

export function setHapticsEnabled(enabled: boolean) {
  override = enabled;
  if (!enabled) {
    if (Platform.OS === 'android') Vibration.cancel();
    else if (Platform.OS === 'web' && typeof navigator !== 'undefined') navigator.vibrate?.(0);
  }
  write = write.catch(() => {}).then(() => AsyncStorage.setItem(key, enabled ? 'on' : 'off'));
  return write;
}

export type HapticEffect = 'tap' | 'selection' | 'correct' | 'incorrect' | 'reward' | 'promotion';

const vibrationPatterns: Record<HapticEffect, number | number[]> = {
  tap: 42,
  selection: 58,
  correct: [0, 65, 75, 65, 75, 105],
  incorrect: [0, 180, 80, 240],
  reward: 115,
  promotion: [0, 95, 55, 145],
};

export async function haptic(effect: HapticEffect = 'tap', event?: string) {
  if (!await getHapticsEnabled()) return;
  if (event && played.has(event)) return;
  const now = Date.now();
  if (effect === 'tap' || effect === 'selection') {
    if (now - lastTap < 80) return;
    lastTap = now;
  }
  if (event) played.add(event);
  try {
    if (Platform.OS === 'android') {
      Vibration.vibrate(vibrationPatterns[effect]);
    } else if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined') navigator.vibrate?.(vibrationPatterns[effect]);
    } else if (effect === 'incorrect') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } else if (effect === 'correct') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (effect === 'selection') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      const style = Haptics.ImpactFeedbackStyle;
      await Haptics.impactAsync(effect === 'promotion' ? style.Heavy : style.Medium);
    }
  } catch {
    // La interacción también funciona sin motor háptico.
  }
}
