import { themedStyles } from '../theme/ThemeProvider';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { components, type ComponentId } from '../data/diagnosticComponents';
import type { PriorKnowledge } from '../data/diagnostic';
import { ContinueButton, useLayout } from '../components/DiagnosticUI';
import { Nebou } from '../components/PrismaArtwork';
import { radius, space, useUI, createUI } from '../prisma';

function TopicCheckbox({ label, checked, color, onPress }: { label: string; checked: boolean; color: string; onPress: () => void }) {
  const styles = useStyles();
  const layout = useLayout();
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
  const layout = useLayout();
  const ui = useUI();
  const styles = useStyles();
  const [expanded, setExpanded] = useState<Partial<Record<ComponentId, boolean>>>({});
  const [prior, setPrior] = useState<PriorKnowledge>({});
  return (
    <>
      <View style={styles.intro}>
        <View style={styles.introTitle}>
          <Text accessibilityRole="header" style={[layout.title, styles.flex]}>¿Cuáles son tus dificultades?</Text>
          <Nebou pose="introduction" diameter={88} />
        </View>
        <Text style={layout.body}>Esto nos ayudará a personalizar tu preparación.</Text>
      </View>
      {components.map(({ id, icon, color, label, topics }) => {
        const selected = prior[id] ?? [];
        const all = selected.length === topics.length;
        return (
          <View key={id} style={[styles.accordion, expanded[id] && styles.open, { borderLeftColor: color }]}>
            <Pressable accessibilityRole="button" aria-expanded={Boolean(expanded[id])}
              onPress={() => setExpanded(current => ({ ...current, [id]: !current[id] }))} style={styles.accordionHeader}>
              <Text style={[styles.icon, { backgroundColor: color }]}>{icon}</Text>
              <Text style={[layout.label, styles.flex]}>{label}</Text>
              {selected.length > 0 && <Text style={styles.count}>{selected.length}/{topics.length}</Text>}
              <Text style={styles.chevron} aria-hidden>{expanded[id] ? '⌃' : '⌄'}</Text>
            </Pressable>
            {expanded[id] && (
              <View style={styles.topics}>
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
              </View>
            )}
          </View>
        );
      })}
      <ContinueButton label="Siguiente" disabled={busy} onPress={() => onStart(prior)} />
    </>
  );
}

const useStyles = themedStyles(colors => {
  const ui = createUI(colors);
  return StyleSheet.create({
    intro: { ...ui.card, backgroundColor: colors.surfaceSecondary, gap: space.sm },
    introTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    accordion: { ...ui.card, borderLeftWidth: 4, padding: 0, overflow: 'hidden' },
    open: { backgroundColor: colors.background },
    accordionHeader: { flexDirection: 'row', minHeight: 64, padding: space.md, alignItems: 'center', gap: space.sm },
    topics: { paddingHorizontal: space.md, borderTopWidth: 1, borderColor: colors.surfaceSecondary },
    row: { flexDirection: 'row', minHeight: 52, paddingVertical: space.sm, alignItems: 'center', gap: space.md },
    flex: { flex: 1 },
    count: { ...ui.caption, borderRadius: radius.pill, overflow: 'hidden',
      paddingHorizontal: space.sm, color: colors.textPrimary, backgroundColor: colors.surfaceSecondary },
    chevron: { ...ui.label, color: colors.accentText, textAlign: 'center', width: 23 },
    icon: { ...ui.label, minWidth: 33, padding: space.xs, textAlign: 'center', borderRadius: radius.sm, overflow: 'hidden' },
    checkbox: { width: 23, height: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderRadius: 5 },
    check: { ...ui.caption, color: colors.textPrimary },
  });
});
