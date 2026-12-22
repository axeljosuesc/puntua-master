import type { SoundEffect } from '../../src/utils/soundTypes';

export const soundAssets: Record<SoundEffect, number> = {
  tap: require("./boton.mp3"),
  selection: require("./boton_alternativo.mp3"),
  correct: require("./correcto.mp3"),
  incorrect: require("./incorrecto.mp3"),
  simulacro: require("./simulacro.mp3"),
  completed: require("./leccion_terminada.mp3"),
  notification: require("./notificacion.mp3"),
  reward: require("./recompensa.mp3"),
  mission: require("./mision_completada.mp3"),
  promotion: require("./subir_rango.mp3"),
  chest: require("./cofre.mp3"),
};
