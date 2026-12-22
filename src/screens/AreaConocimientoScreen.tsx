import { useTheme } from '../theme/ThemeProvider';
import { interaction as haptic } from '../utils/interaction';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Action, useVisualStyles } from '../components/PuntuaVisualUI';
import { knowledgeAreaIds, knowledgeAreas, type KnowledgeArea } from '../data/knowledgeAreas';

export default function AreaConocimientoScreen({ onSave, onExit }: {
  onSave: (area: KnowledgeArea) => Promise<void>;
  onExit: () => void;
}) {
  const S = useVisualStyles();
  const { colors, mode } = useTheme();
  const [selected, setSelected] = useState<KnowledgeArea>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function save() {
    if (!selected || lock.current) return;
    lock.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave(selected);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo guardar tu área. Vuelve a intentarlo.');
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={S.safe}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={[S.content, { padding: 16, gap: 12 }]}>
        <Text accessibilityRole="header" style={S.title}>¿A qué Área de Conocimiento postulas?</Text>
        <Text style={S.body}>El peso de cada materia varia según la carrera.</Text>
        <Text style={S.body}>Por ejemplo, Ciencias naturales pesa más en Medicina.</Text>
        <Text style={S.body}>Selecciona a lo que quieres enfocarte.</Text>
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          {knowledgeAreaIds.map(id => {
            const { title, color } = knowledgeAreas[id];
            const checked = selected === id;
            return (
              <Pressable key={id} accessibilityRole="radio" aria-checked={checked} accessibilityState={{ checked, disabled: saving }}
                disabled={saving} onPress={() => { void haptic('selection'); setSelected(id); setError(''); }}
                style={[S.panel, S.row, { minHeight: 48, borderWidth: 1, borderColor: checked ? colors.focus : colors.controlBorder }]}>
                <View style={{ width: 7, height: 24, borderRadius: 4, backgroundColor: color }} />
                <Text style={[S.strong, S.flex]}>{title}</Text>
                <Text style={[S.strong, { color: colors.accentText }]}>{checked ? '✓' : '○'}</Text>
              </Pressable>
            );
          })}
        </View>
        {!!error && <Text accessibilityRole="alert" style={S.body}>{error}</Text>}
        <Action label={saving ? 'Guardando…' : error ? 'Reintentar' : 'Continuar'}
          onPress={() => void save()} disabled={!selected || saving} />
        <Action label="Salir" onPress={onExit} disabled={saving} secondary />
      </ScrollView>
    </SafeAreaView>
  );
}
