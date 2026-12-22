import { getSoundsEnabled, setSoundsEnabled, soundsAvailable } from '../utils/sounds';
import { createContext, useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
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
  const section = { ...label, color: colors.accentText, paddingTop: 12, borderTopWidth: 1, borderColor: colors.border };
  return (
    <>
      <Text accessibilityRole="header" style={[label, { color: colors.accentText }]}>Preferencias</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <Text style={icon} accessible={false}>≋</Text>
        <View style={{ flex: 1 }}>
          <Text style={label}>Vibraciones</Text>
          <Text style={{ color: colors.textSecondary }}>{enabled == null ? '…' : enabled ? 'Activadas' : 'Desactivadas'}</Text>
        </View>
        <Switch accessibilityLabel="Vibraciones" disabled={enabled == null || saving} value={enabled ?? false}
          trackColor={{ false: colors.controlBorder, true: colors.primary }} onValueChange={change} />
      </View>
      {failed && <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo guardar la vibración para el próximo inicio.</Text>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <Text style={icon} accessible={false}>♪</Text>
        <View style={{ flex: 1 }}><Text style={label}>Efectos de sonido</Text>
          <Text style={{ color: colors.textSecondary }}>{!soundsAvailable ? 'Recursos pendientes de distribución' : soundEnabled ? 'Activados' : 'Desactivados'}</Text></View>
        <Switch accessibilityLabel="Efectos de sonido" disabled={soundEnabled === undefined} value={soundEnabled ?? false}
          trackColor={{ false: colors.controlBorder, true: colors.primary }} onValueChange={value => {
            setSoundEnabled(value); setSoundError(false); void setSoundsEnabled(value).catch(() => setSoundError(true));
          }} />
      </View>
      {soundError && <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo guardar el sonido.</Text>}
      <Text accessibilityRole="header" style={label}>Apariencia</Text>
      {choices.map(([value, symbol, title]) => {
        const selected = selectedMode === value;
        return (
          <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={title} onPress={() => { void haptic(); setMode(value); }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, minHeight: 48,
              backgroundColor: selected || pressed ? colors.surfaceSecondary : colors.surfaceElevated,
              borderRadius: 12, borderWidth: 1, borderColor: selected ? colors.focus : colors.border })}>
            <Text style={icon}>{symbol}</Text>
            <Text style={[label, { flex: 1 }]}>{title}</Text>
            {selected && <Text style={icon}>✓</Text>}
          </Pressable>
        );
      })}
      {saveFailed && <Text accessibilityRole="alert" style={{ color: colors.error }}>No se pudo guardar la apariencia. Vuelve a seleccionarla.</Text>}
      <Text accessibilityRole="header" style={section}>Cuenta</Text>
      <Text selectable style={{ fontFamily: fonts.body, color: colors.textSecondary }}>{email ?? 'Modo invitado'}</Text>
      <Text accessibilityRole="header" style={section}>Sesión</Text>
      <Pressable accessibilityRole="button" onPress={onConfirmExit}
        style={({ pressed }) => ({ minHeight: 48, borderRadius: 12, paddingHorizontal: 12, gap: 10,
          flexDirection: 'row', alignItems: 'center', backgroundColor: pressed ? colors.surfaceSecondary : colors.surfaceElevated })}>
        <Text accessible={false} style={icon}>↪</Text>
        <Text style={[label, { flex: 1 }]}>{email ? 'Cerrar sesión' : 'Volver al acceso'}</Text>
      </Pressable>
    </>
  );
}
