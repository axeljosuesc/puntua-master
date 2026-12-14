import { Text, View } from 'react-native';
import { Action, useVisualStyles } from './PuntuaVisualUI';
import type { ThemeMode } from '../theme/colors';
import { useTheme } from '../theme/ThemeProvider';

const choices = [
  { mode: 'light', icon: '☀', label: 'Modo claro' },
  { mode: 'dark', icon: '☾', label: 'Modo oscuro' },
] as const satisfies readonly { mode: ThemeMode; icon: string; label: string }[];

export function AppearanceSelector() {
  const { mode, setMode, saveFailed, colors } = useTheme();
  const S = useVisualStyles();

  return (
    <View style={S.panel}>
      <Text accessibilityRole="header" style={S.strong}>Apariencia</Text>
      <View style={[S.row, { flexWrap: 'wrap' }]}>
        {choices.map(choice => (
          <Action key={choice.mode} label={choice.icon + ' ' + choice.label}
            accessibilityLabel={choice.label} selected={mode === choice.mode} expand
            onPress={() => setMode(choice.mode)} />
        ))}
      </View>
      {saveFailed && <Text accessibilityRole="alert" style={[S.small, { color: colors.error }]}>
        No se pudo guardar la apariencia. Selecciona el modo para reintentar.
      </Text>}
    </View>
  );
}
