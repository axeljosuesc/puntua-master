import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { prisma, radius } from '../prisma';

const logo: ImageSourcePropType = require('../../lib/puntualogo.png');
const symbol: ImageSourcePropType = require('../../lib/puntuaisotipo.png');

export const nebou = {
  greeting: require('../../nebou_inicio/nebousaludando.png'),
  objective: require('../../nebou_inicio/neboupensativo.png'),
  discovery: require('../../nebou_inicio/nebousorprendido.png'),
  learning: require('../../nebou_inicio/nebouaprendiendo.png'),
  progress: require('../../nebou_inicio/neboulike.png'),
  ready: require('../../nebou_inicio/nebouesperando.png'),
  introduction: require('../../nebou_diagnostico/neboufocoluz.png'),
  thinking: require('../../nebou_diagnostico/neboupreguntandose.png'),
  celebrating: require('../../nebou_diagnostico/nebouaplaudiendoi.png'),
  coaching: require('../../nebou_diagnostico/nebouconresultadosmalos.png'),
} satisfies Record<string, ImageSourcePropType>;

export function PrismaMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={compact ? styles.compact : styles.brand}>
      <Image source={compact ? symbol : logo} resizeMode="contain" style={styles.image}
        accessible accessibilityLabel="PUNTUA" />
    </View>
  );
}

export function Nebou({ pose, diameter }: { pose: keyof typeof nebou; diameter: number }) {
  return <Image source={nebou[pose]} resizeMode="contain"
    style={{ width: diameter, height: diameter }} accessible={false} />;
}

const styles = StyleSheet.create({
  brand: { height: 82, width: '100%', maxWidth: 410, alignSelf: 'center',
    backgroundColor: prisma.artwork, borderRadius: radius.lg, overflow: 'hidden' },
  compact: { width: 46, height: 46, backgroundColor: prisma.artwork, borderRadius: radius.md, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
