import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { components, brand, type ComponentId } from '../data/diagnosticComponents';
import type { PriorKnowledge } from '../data/diagnostic';
import { ContinueButton, layout, NebouPlaceholder } from '../components/DiagnosticUI';

function TopicCheckbox({ label, checked, color, onPress }: { label: string; checked: boolean; color: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" aria-checked={checked} onPress={onPress} style={styles.row}>
      <View style={[styles.checkbox, { borderColor: color }, checked && { backgroundColor: color }]}>
        {checked && <Text style={styles.check}>✓</Text>}
      </View>
      <Text style={[layout.body, styles.flex]}>{label}</Text>
    </Pressable>
  );
}

export default function PriorKnowledgeScreen({ onStart, busy }: { onStart: (prior: PriorKnowledge) => void; busy: boolean }) {
  const [expanded, setExpanded] = useState<Partial<Record<ComponentId, boolean>>>({});
  const [prior, setPrior] = useState<PriorKnowledge>({});
  return (
    <>
      <Text accessibilityRole="header" style={layout.title}>¿Cuáles son tus principales dificultades?</Text>
      <Text style={layout.body}>Selecciona las materias o los temas que consideras que necesitas reforzar. Esto nos ayudará a personalizar tu preparación.</Text>
      <NebouPlaceholder />
      {components.map(({ id, icon, color, label, topics }) => {
        const selected = prior[id] ?? [];
        const all = selected.length === topics.length;
        return (
          <View key={id} style={[layout.card, { borderLeftWidth: 5, borderLeftColor: color }]}>
            <Pressable accessibilityRole="button" aria-expanded={Boolean(expanded[id])}
              onPress={() => setExpanded(current => ({ ...current, [id]: !current[id] }))} style={styles.row}>
              <Text style={[styles.icon, { backgroundColor: color }]}>{icon}</Text>
              <Text style={[layout.label, styles.flex]}>{label}</Text>
              {selected.length > 0 && <Text style={layout.body}>{selected.length}/{topics.length}</Text>}
              <Text style={layout.label}>{expanded[id] ? '▴' : '▾'}</Text>
            </Pressable>
            {expanded[id] && (
              <>
                <TopicCheckbox label="No domino este componente." checked={all} color={color}
                  onPress={() => setPrior(current => ({
                    ...current, [id]: (current[id]?.length ?? 0) === topics.length ? [] : topics.map(topic => topic.id),
                  }))} />
                {topics.map(topic => (
                  <TopicCheckbox key={topic.id} label={topic.label} color={color} checked={selected.includes(topic.id)}
                    onPress={() => setPrior(current => {
                      const ids = current[id] ?? [];
                      return { ...current, [id]: ids.includes(topic.id) ? ids.filter(value => value !== topic.id) : [...ids, topic.id] };
                    })} />
                ))}
              </>
            )}
          </View>
        );
      })}
      <ContinueButton label="Siguiente" disabled={busy} onPress={() => onStart(prior)} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', minHeight: 48, alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  icon: { color: brand.night, fontWeight: '900', minWidth: 30, padding: 5, textAlign: 'center', borderRadius: 5 },
  checkbox: { width: 23, height: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  check: { color: brand.night, fontWeight: '900' },
});
