import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';
import { soundAssets } from '../../assets/sonidos/sources';
import type { SoundEffect } from './soundTypes';

const key = 'puntua:sounds';
const preference = AsyncStorage.getItem(key).then(value => value !== 'off', () => true);
let override: boolean | undefined;
let pendingWrite = Promise.resolve();
let player: AudioPlayer | undefined;
let lastTap = -Infinity;
let lastPriority = false;
let generation = 0;
let foreground = AppState.currentState == null || AppState.currentState === 'active';
const played = new Set<string>();
export const soundsAvailable = Object.keys(soundAssets).length > 0;

export async function getSoundsEnabled() {
  const saved = await preference;
  return override ?? saved;
}

function stop() {
  generation++;
  try { player?.remove(); } catch { /* El audio es opcional. */ }
  player = undefined;
}

export function setSoundsEnabled(enabled: boolean) {
  override = enabled;
  if (!enabled) stop();
  pendingWrite = pendingWrite.catch(() => {}).then(() => AsyncStorage.setItem(key, enabled ? 'on' : 'off'));
  return pendingWrite;
}

export async function sound(effect: SoundEffect, event?: string) {
  const asset = soundAssets[effect];
  const request = generation;
  if (asset == null || !foreground || !await getSoundsEnabled() || request !== generation || !foreground) return;
  if (event && played.has(event)) return;
  const normal = effect === 'tap' || effect === 'selection';
  const now = Date.now();
  if (normal && (now - lastTap < 100 || (lastPriority && player?.playing))) return;
  if (normal) lastTap = now;
  if (event) {
    if (played.size >= 512) played.delete(played.values().next().value!);
    played.add(event);
  }
  try {
    if (!player) player = createAudioPlayer(asset);
    else { player.pause(); player.replace(asset); }
    player.volume = normal ? 0.45 : 0.7;
    lastPriority = !normal;
    player.play();
  } catch {
    stop();
  }
}

AppState.addEventListener('change', state => {
  foreground = state === 'active';
  if (!foreground) stop();
});
