import { haptic, type HapticEffect } from './haptics';
import { sound } from './sounds';
import type { SoundEffect } from './soundTypes';

export function interaction(effect: HapticEffect = 'tap', event?: string, audio: SoundEffect = effect) {
  void haptic(effect, event);
  void sound(audio, event);
}
