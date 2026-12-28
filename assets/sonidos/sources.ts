import type { SoundEffect } from '../../src/utils/soundTypes';

export const soundAssets: Record<SoundEffect, number> = {
  tap: require("./clic-seco.wav"),
  navigation: require("./toque-suave.wav"),
  selection: require("./boton_alternativo.mp3"),
  correct: require("./acierto-suave.wav"),
  incorrect: require("./error-suave.wav"),
  completed: require("./leccion_terminada.mp3"),
  notification: require("./aviso-suave.wav"),
  reward: require("./premio-suave.wav"),
  mission: require("./recompensa.mp3"),
  promotion: require("./rango-suave.wav"),
  chest: require("./cofre.mp3"),
};
