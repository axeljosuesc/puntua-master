import { getSoundsEnabled, setSoundsEnabled, soundsAvailable } from '../utils/sounds';
import { createContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { fonts } from '../prisma';
import { useTheme } from '../theme/ThemeProvider';
import { interaction as haptic } from '../utils/interaction';
import { getHapticsEnabled, setHapticsEnabled } from '../utils/haptics';

export const SessionExitContext = createContext<(() => void) | null>(null);

const choices = [
  ['light', '☀︎', 'Modo claro'],
  ['dark', '☾', 'Modo oscuro'],
  ['system', '▯', 'Predeterminado del sistema'],
] as const;

export function SettingsOptions({ email, onConfirmExit }: { email?: string; onConfirmExit: () => void }) {
  const { selectedMode, setMode, saveFailed, colors } = useTheme();
  const [enabled, setEnabled] = useState<boolean>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>();
  const [soundError, setSoundError] = useState(false);
  useEffect(() => { void getSoundsEnabled().then(setSoundEnabled); }, []);
  useEffect(() => { void getHapticsEnabled().then(setEnabled); }, []);

  async function change(enabled: boolean) {
    setSaving(true);
    setEnabled(enabled);
    setFailed(false);
    try {
      await setHapticsEnabled(enabled);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const label = { color: colors.textPrimary, fontFamily: fonts.strong, fontSize: 14 };
  const icon = { color: colors.accentText, width: 30, fontSize: 23, textAlign: 'center' as const };
  const detail = { color: colors.textSecondary, fontFamily: fonts.body, fontSize: 13, lineHeight: 19 };
  const section = { color: colors.textPrimary, fontFamily: fonts.heading, fontSize: 16 };
  const card = { borderColor: colors.border, backgroundColor: colors.surface };
  return (
    <View style={styles.settings}>
      <View style={styles.group}>
        <Text accessibilityRole="header" style={section}>Preferencias</Text>
        <View style={[styles.card, card]}>
          <View style={styles.row}>
            <View style={styles.copy}>
              <Text style={label}>Vibraciones</Text>
              <Text style={detail}>{enabled == null ? 'Cargando…' : enabled ? 'Activadas' : 'Desactivadas'}</Text>
            </View>
            <Switch accessibilityLabel="Vibraciones" disabled={enabled == null || saving} value={enabled ?? false}
              trackColor={{ false: colors.controlBorder, true: colors.primary }} onValueChange={change} />
          </View>
          {failed && <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo guardar la vibración para el próximo inicio.</Text>}
          <View style={[styles.row, styles.divider, { borderColor: colors.border }]}>
            <View style={styles.copy}>
              <Text style={label}>Efectos de sonido</Text>
              <Text style={detail}>{!soundsAvailable ? 'Recursos pendientes de distribución'
                : soundEnabled == null ? 'Cargando…' : soundEnabled ? 'Activados' : 'Desactivados'}</Text>
            </View>
            <Switch accessibilityLabel="Efectos de sonido" disabled={soundEnabled === undefined} value={soundEnabled ?? false}
              trackColor={{ false: colors.controlBorder, true: colors.primary }} onValueChange={value => {
                setSoundEnabled(value); setSoundError(false); void setSoundsEnabled(value).catch(() => setSoundError(true));
              }} />
          </View>
          {soundError && <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo guardar el sonido.</Text>}
        </View>
      </View>
      <View style={styles.group} accessibilityRole="radiogroup">
        <Text accessibilityRole="header" style={section}>Apariencia</Text>
      {choices.map(([value, symbol, title]) => {
        const selected = selectedMode === value;
        return (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={title} onPress={() => { void haptic(); setMode(value); }}
            style={({ pressed }) => [styles.option, {
              backgroundColor: selected ? colors.primary : pressed ? colors.surfaceSecondary : colors.surface,
              borderColor: selected ? colors.primary : colors.border,
            }]}>
            <Text accessible={false} style={[icon, selected && { color: colors.primaryText }]}>{symbol}</Text>
            <Text style={[label, styles.copy, selected && { color: colors.primaryText }]}>{title}</Text>
            {selected && <Text accessible={false} style={{ color: colors.primaryText }}>✓</Text>}
          </Pressable>
        );
      })}
      {saveFailed && <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo guardar la apariencia. Vuelve a seleccionarla.</Text>}
      </View>
      <View style={styles.group}>
        <Text accessibilityRole="header" style={section}>Cuenta</Text>
        <View style={[styles.card, card]}>
          <Text selectable style={detail}>{email ?? 'Modo invitado'}</Text>
          <Pressable accessibilityRole="button" onPress={onConfirmExit}
            style={({ pressed }) => [styles.option, {
              backgroundColor: pressed ? colors.surfaceSecondary : colors.errorSurface,
              borderColor: colors.border,
            }]}>
            <Text style={[label, styles.copy, { color: colors.error }]}>{email ? 'Cerrar sesión' : 'Volver al acceso'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  settings: { gap: 16 },
  group: { gap: 8 },
  card: { borderRadius: 16, padding: 12, gap: 8, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  copy: { flex: 1, minWidth: 0 },
  divider: { borderTopWidth: 1, paddingTop: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
});
