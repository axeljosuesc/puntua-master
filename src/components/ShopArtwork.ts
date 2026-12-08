import type { ImageSourcePropType } from 'react-native';

export const shopArtwork: Record<'nebou' | 'closed' | 'open', ImageSourcePropType> = {
  nebou: require('../../assets/tienda/tienda.png'),
  closed: require('../../assets/tienda/cerrado.png'),
  open: require('../../assets/tienda/abierto.png'),
};
