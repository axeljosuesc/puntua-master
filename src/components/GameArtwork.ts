import type { ImageSourcePropType } from 'react-native';
import type { SubjectId } from '../types/puntuaVisual';
import type { VisualRoutes } from '../navigation/PuntuaVisualNavigator';
import type { ChestId } from '../data/shopCatalog';

export const tabArtwork: Record<keyof VisualRoutes, ImageSourcePropType> = {
  Libro: require('../../assets/ÍCONOS NAV/Icon_Inicio.png'),
  Misiones: require('../../assets/ÍCONOS NAV/Icon_Misiones.png'),
  Tienda: require('../../assets/ÍCONOS NAV/Icon_Tienda.png'),
  Perfil: require('../../assets/ÍCONOS NAV/Icon_Perfil.png'),
};

export const settingsArtwork: ImageSourcePropType = require('../../assets/ÍCONOS NAV/Icon_Ajustes.png');

export const indicators = {
  sucre: require('../../assets/Moneda y Racha/Sucre.png'),
  streak: require('../../assets/Moneda y Racha/Racha.png'),
} satisfies Record<'sucre' | 'streak', ImageSourcePropType>;

export const missionBanner: ImageSourcePropType = require('../../assets/misiones.png');

type Reaction = 'neutral' | 'correct' | 'incorrect';
export const quizArtwork: Record<SubjectId, Record<Reaction, ImageSourcePropType>> = {
  math: {
    neutral: require('../../assets/pruebas-nebous/mate-nebou.png'),
    correct: require('../../assets/pruebas-nebous/nebou-matematicas-bien.png'),
    incorrect: require('../../assets/pruebas-nebous/nebou-matematicas-mal.png'),
  },
  language: {
    neutral: require('../../assets/pruebas-nebous/lengua-nebou.png'),
    correct: require('../../assets/pruebas-nebous/nebou-lengua-y-literatura-bien.png'),
    incorrect: require('../../assets/pruebas-nebous/nebou-lengua-y-literatura-mal.png'),
  },
  science: {
    neutral: require('../../assets/pruebas-nebous/natu-nebou.png'),
    correct: require('../../assets/pruebas-nebous/nebou-ciencias-naturales-bien.png'),
    incorrect: require('../../assets/pruebas-nebous/nebou-ciencias-naturales-mal.png'),
  },
  social: {
    neutral: require('../../assets/pruebas-nebous/sociales-nebou.png'),
    correct: require('../../assets/pruebas-nebous/nebou-ciencias-sociales-bien.png'),
    incorrect: require('../../assets/pruebas-nebous/nebou-ciencias-sociales-mal.png'),
  },
  abstract: {
    neutral: require('../../assets/pruebas-nebous/abstracto-nebou.png'),
    correct: require('../../assets/pruebas-nebous/nebou-razonamiento-abstracto-bien.png'),
    incorrect: require('../../assets/pruebas-nebous/nebou-razonamiento-abstracto-mal.png'),
  },
};

export const chestArtwork: Record<ChestId | 'mission', Record<'closed' | 'open', ImageSourcePropType>> = {
  common: {
    closed: require('../../assets/cofresfinales/cofrecomuncerrado.png'),
    open: require('../../assets/cofresfinales/cofrecomunabierto.png'),
  },
  special: {
    closed: require('../../assets/cofresfinales/cofreespecialcerrado.png'),
    open: require('../../assets/cofresfinales/cofreespecialabierto.png'),
  },
  superior: {
    closed: require('../../assets/cofresfinales/cofresuperiorcerrado.png'),
    open: require('../../assets/cofresfinales/cofresuperiorabierto.png'),
  },
  mission: {
    closed: require('../../assets/cofresfinales/cofremisionescerrado.png'),
    open: require('../../assets/cofresfinales/cofremisionesabierto.png'),
  },
};
