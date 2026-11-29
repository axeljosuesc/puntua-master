import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { brand } from '../data/diagnosticComponents';

type NebouExpression = 'neutral' | 'happy' | 'encouraging';
const nebouImages: Partial<Record<NebouExpression, ImageSourcePropType>> = {};

export function NebouPlaceholder({ image, expression = 'neutral' }: {
  image?: ImageSourcePropType;
  expression?: NebouExpression;
}) {
  const source = image ?? nebouImages[expression];
  return (
    <View style={styles.nebou}>
      {source ? <Image source={source} resizeMode="contain" style={styles.image} accessibilityLabel="Nebou" />
        : <Text style={layout.body}>Imagen de Nebou</Text>}
    </View>
  );
}

export function ProgressBar({ value, color = brand.university }: { value: number; color?: string }) {
  return (
    <View style={styles.track} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <View style={{ width: `${value}%`, backgroundColor: color, flex: 1 }} />
    </View>
  );
}

export function ContinueButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && { opacity: 0.55 }]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export const layout = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F0F5FF' },
  content: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: 20, gap: 16 },
  title: { color: brand.night, fontFamily: 'Sora_800ExtraBold', fontSize: 28 },
  body: { color: brand.night, fontFamily: 'Inter_400Regular', fontSize: 16 },
  label: { color: brand.night, fontFamily: 'Inter_700Bold', fontSize: 16 },
  card: { backgroundColor: brand.white, padding: 16, borderRadius: 14, gap: 10 },
  error: { color: '#9E2332', fontSize: 15 },
});
const styles = StyleSheet.create({
  nebou: { width: 132, height: 96, alignSelf: 'center', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#E4ECFE', borderColor: brand.electric, borderWidth: 1, borderStyle: 'dashed', borderRadius: 16 },
  image: { width: '100%', height: '100%' },
  track: { height: 9, borderRadius: 5, overflow: 'hidden', backgroundColor: '#DCE6F7' },
  button: { minHeight: 52, padding: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.university },
  buttonText: { color: brand.white, fontFamily: 'Inter_700Bold', fontSize: 16 },
});
