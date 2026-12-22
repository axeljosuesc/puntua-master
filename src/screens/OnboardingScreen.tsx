import { themedStyles } from '../theme/ThemeProvider';
import { interaction as haptic } from '../utils/interaction';

import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ContinueButton } from '../components/DiagnosticUI';
import { Nebou, nebou, PrismaMark } from '../components/PrismaArtwork';
import { radius, space, useUI, createUI } from '../prisma';

type Props = {
  onComplete: () => void;
};

type Page = {
  title: string;
  description: string;
  pose: keyof typeof nebou;
  options?: string[];
};

const pages: Page[] = [
  {
    pose: 'greeting',
    title: 'HOLA, SOY NEBOU',
    description:
      'Seré tu compañero de estudio para el camino a la Universidad',
  },
  {
    pose: 'objective',
    title: '¿CUÁL ES TU OBJETIVO?',
    description: '¿Qué buscas?',
    options: [
      'Ingresar a la universidad',
      'Reforzar mis conocimientos',
      'Explorar y aprender',
    ],
  },
  
  {
    pose: 'learning',
    title: 'ESTUDIA LO QUE NECESITAS',
    description:
      'Practica lo que necesitas para tu examen, detecta tus fortalezas y debilidades.',
  },
  {
    pose: 'progress',
    title: 'HAZ DEL ESTUDIO UN HÁBITO',
    description:
      'Avanza paso a paso ganando puntos de experiencia, superando misiones, desbloqueando cofres y rangos, a la vez que tienes tu propia racha de estudio',
  },
  {
    pose: 'ready',
    title: 'TU PRIMER PASO EMPIEZA AHORA',
    description:
      'Cada gran meta comienza con un primer paso, tú ya acabas de darlo, ¿listo?',
  },
];

export default function OnboardingScreen({ onComplete }: Props) {
  const ui = useUI();
  const styles = useStyles();
  const [pageIndex, setPageIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);

  const page = pages[pageIndex];
  const last = pageIndex === pages.length - 1;
  const needsChoice = Boolean(page.options?.length);
  const canProceed = !needsChoice || Boolean(answers[pageIndex]);

  async function next() {
    if (!canProceed || saving) return;

    if (!last) {
      setPageIndex((index) => index + 1);
      return;
    }

    setSaving(true);

    try {
      await AsyncStorage.setItem(
        'puntua_onboarding_answers',
        JSON.stringify({
          objective: answers[1],
          discovery: answers[2],
        }),
      );

      onComplete();
    } catch (error) {
      console.error('No se pudieron guardar las respuestas:', error);
      Alert.alert(
        'No se pudo continuar',
        'Inténtalo nuevamente.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={ui.page}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brand}><PrismaMark compact={pageIndex !== 0} /></View>
          <Text style={ui.caption}>
            {pageIndex + 1} / {pages.length}
          </Text>
        </View>

        <View style={styles.progress} accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={pages.length} aria-valuenow={pageIndex + 1}>
          {pages.map((_, i) => (
            <View
              key={i}
              style={[
                styles.segment,
                i <= pageIndex && styles.segmentActive,
              ]}
            />
          ))}
        </View>

        <View style={styles.hero}>
          <View style={styles.mascotContainer}>
            <Nebou pose={page.pose} diameter={176} />
          </View>

          <Text accessibilityRole="header" style={styles.title}>{page.title}</Text>

          <Text style={styles.description}>
            {page.description}
          </Text>
        </View>

        <View style={styles.options}>
          {page.options?.map((option) => {
            const selected = answers[pageIndex] === option;

            return (
              <TouchableOpacity
                key={option}
                accessibilityRole="radio"
                aria-checked={selected}
                onPress={() => {
                  if (selected) return;
                  void haptic('selection');
                  setAnswers((old) => ({
                    ...old,
                    [pageIndex]: option,
                  }));
                }}
                style={[
                  styles.option,
                  selected && ui.selected,
                ]}
              >
                <Text style={styles.optionLabel}>
                  {option}
                </Text>

                <Text style={styles.radio}>
                  {selected ? '●' : '○'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.footer}>
          {pageIndex > 0 && (
            <ContinueButton label="Atrás" secondary disabled={saving} onPress={() => setPageIndex(index => index - 1)} />
          )}
          <View style={styles.forward}>
            <ContinueButton label={saving ? 'Guardando…' : last ? '¡Estoy listo!' : 'Continuar'}
              disabled={!canProceed || saving} onPress={next} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = themedStyles(colors => {
  const ui = createUI(colors);
  return StyleSheet.create({
    content: { flexGrow: 1, width: '100%', maxWidth: 600, alignSelf: 'center', padding: space.xl, gap: space.lg },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.lg },
    brand: { flex: 1 },
    progress: { flexDirection: 'row', gap: space.xs },
    segment: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary },
    segmentActive: { backgroundColor: colors.accentText },
    hero: { ...ui.card, flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: space.xl },
    mascotContainer: { width: 192, height: 192, borderRadius: radius.pill, alignItems: 'center',
      justifyContent: 'center', backgroundColor: colors.surfaceSecondary },
    title: { ...ui.title, textAlign: 'center' },
    description: { ...ui.body, color: colors.textMuted, textAlign: 'center' },
    options: { gap: space.sm },
    option: { ...ui.card, minHeight: 52, padding: space.md, flexDirection: 'row', alignItems: 'center', gap: space.sm },
    optionLabel: { ...ui.body, flex: 1 },
    radio: { ...ui.label, color: colors.accentText },
    footer: { flexDirection: 'row', gap: space.md, marginTop: 'auto' },
    forward: { flex: 1 },
  });
});
