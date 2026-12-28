import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, preload, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';
import { soundAssets } from '../../assets/sonidos/sources';
import type { SoundEffect } from './soundTypes';

const key = 'puntua:sounds';
let saved: boolean | undefined;
const preference = AsyncStorage.getItem(key).then(value => saved = value !== 'off', () => saved = true);
let override: boolean | undefined;
let pendingWrite = Promise.resolve();
let player: AudioPlayer | undefined;
let delivering = false;
const delivery: number[] = [];
let lastTap = -Infinity;
let lastPriority = false;
let generation = 0;
let foreground = AppState.currentState == null || AppState.currentState === 'active';
const played = new Set<string>();
export const soundsAvailable = Object.keys(soundAssets).length > 0;

export async function getSoundsEnabled() {
  if (saved === undefined) await preference;
  return override ?? saved ?? true;
}

function stop() {
  delivery.length = 0;
  delivering = false;
  generation++;
  try { player?.remove(); } catch { /* El audio es opcional. */ }
  player = undefined;
}

let warmed = false;
function warmSounds() {
  if (!foreground || warmed) return;
  warmed = true;
  for (const asset of Object.values(soundAssets)) void preload(asset).catch(() => {});
}

void preference.then(() => { if (override ?? saved) warmSounds(); });

export function setSoundsEnabled(enabled: boolean) {
  override = enabled;
  if (enabled) warmSounds();
  else stop();
  pendingWrite = pendingWrite.catch(() => {}).then(() => AsyncStorage.setItem(key, enabled ? 'on' : 'off'));
  return pendingWrite;
}

export async function sound(effect: SoundEffect, event?: string) {
  const asset = soundAssets[effect];
  const request = generation;
  if (asset == null || !foreground) return;
  if (saved === undefined && override === undefined) await preference;
  if (!(override ?? saved) || request !== generation || !foreground) return;
  if (event && played.has(event)) return;
  const normal = effect === 'tap' || effect === 'navigation' || effect === 'selection';
  const now = Date.now();
  if (normal && (now - lastTap < 100 || (lastPriority && player?.playing))) return;
  if (normal) lastTap = now;
  if (event) {
    if (played.size >= 512) played.delete(played.values().next().value!);
    played.add(event);
  }
  try {
    if (delivering && normal) return;
    if (delivering && effect === 'chest') {
      delivery.push(asset);
      return;
    }
    if (!player) {
      player = createAudioPlayer(asset);
      const current = player;
      current.addListener?.('playbackStatusUpdate', status => {
        if (current !== player || !status.didJustFinish || !delivering) return;
        const next = delivery.shift();
        if (next === undefined) { delivering = false; return; }
        try { current.replace(next); current.play(); } catch { stop(); }
      });
    }
    else { player.pause(); player.replace(asset); }
    delivery.length = 0;
    delivering = effect === 'chest';
    player.volume = effect === 'chest' ? 0.7 : normal ? 0.38 : 0.55;
    lastPriority = !normal;
    player.play();
  } catch {
    stop();
  }
}

AppState.addEventListener('change', state => {
  foreground = state === 'active';
  if (!foreground) stop();
  else if (override ?? saved) warmSounds();
});
