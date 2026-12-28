import { haptic, type HapticEffect } from './haptics';
import { sound } from './sounds';
import type { SoundEffect } from './soundTypes';

export async function interaction(effect: HapticEffect = 'tap', event?: string, audio: SoundEffect = effect) {
  await Promise.all([sound(audio, event), haptic(effect, event)]);
}
