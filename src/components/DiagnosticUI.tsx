import type { ThemeColors } from '../theme/colors';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { interaction as haptic } from '../utils/interaction';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { createUI, radius, size, space, useUI, type academicColors } from '../prisma';

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.track} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <View style={{ width: `${value}%`, backgroundColor: color ?? colors.primary, flex: 1 }} />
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
  const ui = useUI();
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy, disabled: disabled || busy }}
      disabled={disabled || busy} onPress={() => { if (disabled || busy) return; if (tactile) void haptic(); onPress(); }}
      style={({ pressed }) => [ui.button, secondary && ui.secondary, pressed && !secondary && ui.pressed, (disabled || busy) && ui.disabled]}>
      {busy ? <ActivityIndicator color={colors.disabledText} /> : <Text style={[ui.buttonText,
        secondary && { color: colors.textPrimary }, disabled && { color: colors.disabledText }]}>{label}</Text>}
    </Pressable>
  );
}

export function AreaLabel({ label, color }: { label: string; color: (typeof academicColors)[keyof typeof academicColors] }) {
  const styles = useStyles();
  const ui = useUI();
  return (
    <View style={styles.area}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={ui.caption}>{label}</Text>
    </View>
  );
}

export const createLayout = (colors: ThemeColors) => {
  const ui = createUI(colors);
  return StyleSheet.create({
    ...ui,
    content: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: space.lg, paddingBottom: space.section, gap: space.lg },
    diagnosticCard: { ...ui.card, gap: space.sm },
    error: { ...ui.body, color: colors.error, fontSize: size.small },
  });
};
export const useLayout = themedStyles(createLayout);
const useStyles = themedStyles(colors => StyleSheet.create({
  track: { height: 9, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceSecondary },
  area: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
}));
