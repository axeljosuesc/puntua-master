import { quizArtwork } from './GameArtwork';
import type { SubjectId } from '../types/puntuaVisual';
import { themedStyles } from '../theme/ThemeProvider';
import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { radius } from '../prisma';

export const logo: ImageSourcePropType = require('../../assets/puntualogo.png');
const symbol: ImageSourcePropType = require('../../assets/puntuaisotipo.png');

export const nebou = {
  greeting: require('../../assets/nebou_inicio/nebousaludando.png'),
  objective: require('../../assets/nebou_inicio/neboupensativo.png'),
  discovery: require('../../assets/nebou_inicio/nebousorprendido.png'),
  learning: require('../../assets/nebou_inicio/nebouaprendiendo.png'),
  progress: require('../../assets/nebou_inicio/neboulike.png'),
  ready: require('../../assets/nebou_inicio/nebouesperando.png'),
  introduction: require('../../assets/nebou_diagnostico/neboufocoluz.png'),
  thinking: require('../../assets/nebou_diagnostico/neboupreguntandose.png'),
  celebrating: require('../../assets/nebou_diagnostico/nebouaplaudiendoi.png'),
  coaching: require('../../assets/nebou_diagnostico/nebouconresultadosmalos.png'),
} satisfies Record<string, ImageSourcePropType>;

export function PrismaMark({ compact = false }: { compact?: boolean }) {
  const styles = useStyles();
  return (
    <View style={compact ? styles.compact : styles.brand}>
      <Image source={compact ? symbol : logo} resizeMode="contain" style={styles.image}
        accessible accessibilityLabel="PUNTUA" />
    </View>
  );
}

export function QuizNebou({ subject, correct, size = 68 }: {
  subject: SubjectId; correct?: boolean; size?: number;
}) {
  const reaction = correct == null ? 'neutral' : correct ? 'correct' : 'incorrect';
  return <Image key={subject + reaction} source={quizArtwork[subject][reaction]} resizeMode="contain"
    style={{ width: size, height: size }} accessible={false} />;
}

export function Nebou({ pose, diameter }: { pose: keyof typeof nebou; diameter: number }) {
  return <Image source={nebou[pose]} resizeMode="contain"
    style={{ width: diameter, height: diameter }} accessible={false} />;
}

const useStyles = themedStyles(colors => StyleSheet.create({
  brand: { height: 82, width: '100%', maxWidth: 410, alignSelf: 'center',
    backgroundColor: colors.brandBackdrop, borderRadius: radius.lg, overflow: 'hidden' },
  compact: { width: 46, height: 46, backgroundColor: colors.brandBackdrop, borderRadius: radius.md, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
}));
