import { haptic } from '../utils/haptics';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { prisma, radius, size, space, ui, type academicColors } from '../prisma';

export function ProgressBar({ value, color = prisma.lime }: { value: number; color?: string }) {
  return (
    <View style={styles.track} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <View style={{ width: `${value}%`, backgroundColor: color, flex: 1 }} />
    </View>
  );
}

export function ContinueButton({ label, onPress, disabled, secondary, busy, tactile = true }: {
  label: string;
  onPress: () => void;
  tactile?: boolean;
  disabled?: boolean;
  secondary?: boolean;
  busy?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy }}
      disabled={disabled || busy} onPress={() => { if (disabled || busy) return; if (tactile) void haptic(); onPress(); }}
      style={({ pressed }) => [ui.button, secondary && ui.secondary, pressed && ui.pressed, (disabled || busy) && ui.disabled]}>
      {busy ? <ActivityIndicator color={prisma.obsidian} /> : <Text style={ui.buttonText}>{label}</Text>}
    </Pressable>
  );
}

export function AreaLabel({ label, color }: { label: string; color: (typeof academicColors)[keyof typeof academicColors] }) {
  return (
    <View style={styles.area}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={ui.caption}>{label}</Text>
    </View>
  );
}

export const layout = StyleSheet.create({
  ...ui,
  content: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: space.lg, paddingBottom: space.section, gap: space.lg },
  diagnosticCard: { ...ui.card, gap: space.sm },
  error: { ...ui.body, color: prisma.error, fontSize: size.small },
});
const styles = StyleSheet.create({
  track: { height: 9, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: prisma.lavender },
  area: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
});
