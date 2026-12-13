import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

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
  write = write.catch(() => {}).then(() => AsyncStorage.setItem(key, enabled ? 'on' : 'off'));
  return write;
}

export type HapticEffect = 'tap' | 'selection' | 'correct' | 'incorrect' | 'reward' | 'promotion';

export async function haptic(effect: HapticEffect = 'tap', event?: string) {
  if (Platform.OS === 'web' || !await getHapticsEnabled()) return;
  if (event && played.has(event)) return;
  const now = Date.now();
  if (effect === 'tap' || effect === 'selection') {
    if (now - lastTap < 80) return;
    lastTap = now;
  }
  if (event) played.add(event);
  try {
    if (Platform.OS === 'android') {
      const effects = Haptics.AndroidHaptics;
      const pattern = {
        tap: effects.Context_Click, selection: effects.Segment_Tick,
        correct: effects.Confirm, incorrect: effects.Reject,
        reward: effects.Context_Click, promotion: effects.Long_Press,
      };
      await Haptics.performAndroidHapticsAsync(pattern[effect]);
    } else if (effect === 'selection' || effect === 'reward') {
      await Haptics.selectionAsync();
    } else if (effect === 'tap' || effect === 'promotion') {
      await Haptics.impactAsync(effect === 'tap' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
    } else {
      await Haptics.notificationAsync(effect === 'correct' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    }
  } catch {
    // La interacción también funciona sin motor háptico.
  }
}
