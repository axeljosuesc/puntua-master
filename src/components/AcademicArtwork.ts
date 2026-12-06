import type { ImageSourcePropType } from 'react-native';
import type { RankName, SubjectId } from '../types/puntuaVisual';

export const bookArtwork = {
  cover: require('../../assets/libro/portada.png'),
  general: require('../../assets/libro/simulacro.png'),
} satisfies Record<'cover' | 'general', ImageSourcePropType>;

export const subjectArtwork = {
  math: require('../../assets/libro/matematicas.png'),
  language: require('../../assets/libro/lengua.png'),
  social: require('../../assets/libro/sociales.png'),
  science: require('../../assets/libro/naturales.png'),
  abstract: require('../../assets/libro/razonamiento.png'),
} satisfies Record<SubjectId, ImageSourcePropType>;

export const rankArtwork = {
  Postulante: require('../../assets/rangos/Postulante.png'),
  Aspirante: require('../../assets/rangos/Aspirante.png'),
  Competidor: require('../../assets/rangos/Competidor.png'),
  Candidato: require('../../assets/rangos/Candidato.png'),
  Destacado: require('../../assets/rangos/Destacado.png'),
  Sobresaliente: require('../../assets/rangos/Sobresaliente.png'),
} satisfies Record<RankName, ImageSourcePropType>;
