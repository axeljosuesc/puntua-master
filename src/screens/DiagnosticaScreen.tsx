import { interaction } from '../utils/interaction';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AreaLabel, ContinueButton, useLayout, ProgressBar } from '../components/DiagnosticUI';
import { QuizNebou } from '../components/PrismaArtwork';
import { radius, size, space, useUI, createUI } from '../prisma';
import { components } from '../data/diagnosticComponents';
import { questions, type OptionId } from '../data/DiagnosticaQuestions';
import { createAttempt, loadDiagnostic, saveAttempt, saveDraft, type Attempt, type CompletedAttempt, type PriorKnowledge } from '../data/diagnostic';
import PriorKnowledgeScreen from './PriorKnowledgeScreen';
import DiagnosticaResultados from './DiagnosticaResultados';


function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export default function DiagnosticaScreen({ userId, onFinish }: { userId?: string; onFinish: () => void }) {
  const ui = useUI();
  const layout = useLayout();
  const { colors } = useTheme();
  const styles = useStyles();
  const [attempt, setAttempt] = useState<Attempt>();
  const [completed, setCompleted] = useState<CompletedAttempt>();
  const [index, setIndex] = useState(0);
  const [options] = useState(() => questions.map(question => shuffle(question.options)));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const question = questions[index];
  const selected = attempt?.answers[question.id];
  const component = components.find(item => item.id === question.component)!;

  useEffect(() => {
    let active = true;
    loadDiagnostic(userId).then(record => {
      if (!active || !record) return;
      if ('completedAt' in record) setCompleted(record);
      else {
        setAttempt(record);
        setIndex(Math.min(Object.keys(record.answers).length, questions.length - 1));
      }
    }).catch(() => {
      if (active) setError('No se pudo recuperar el diagnóstico guardado.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [userId]);

  async function persist(operation: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch {
      setError('No se pudo guardar el diagnóstico. Intenta de nuevo.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function start(prior: PriorKnowledge) {
    void persist(async () => {
      setAttempt(await createAttempt(prior, userId));
      scroll.current?.scrollTo({ y: 0, animated: false });
    });
  }

  function answer(option: OptionId) {
    if (!attempt || selected) return;
    void persist(async () => {
      const next = { ...attempt, answers: { ...attempt.answers, [question.id]: option } };
      await saveDraft(next);
      setAttempt(next);
      void interaction(option === question.correct ? 'correct' : 'incorrect', attempt.id + ':' + question.id);
    });
  }

  function advance() {
    if (!attempt || !selected || pending.current) return;
    if (index === questions.length - 1) {
      void persist(async () => {
        const result = { ...attempt, completedAt: new Date().toISOString() };
        await saveDraft(result);
        setCompleted(result);
        void interaction('reward', attempt.id + ':diagnostic-completed', 'completed');
        scroll.current?.scrollTo({ y: 0, animated: false });
      });
    } else {
      setIndex(index + 1);
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={layout.page}>
      <ScrollView ref={scroll} contentContainerStyle={layout.content}>
        {error !== '' && <Text accessibilityRole="alert" style={layout.error}>{error}</Text>}
        {loading ? <ActivityIndicator color={colors.accentText} />
          : completed ? <DiagnosticaResultados attempt={completed} busy={busy} onFinish={() => {
            void persist(async () => {
              await saveAttempt(completed, userId);
              onFinish();
            });
          }} />
            : !attempt ? <PriorKnowledgeScreen busy={busy} onStart={start} />
              : (
                <>
                  <View style={styles.progressPanel}>
                    <Text accessibilityRole="header" style={styles.progressTitle}>Evaluación diagnóstica</Text>
                    <Text style={styles.progressLabel}>Pregunta {index + 1} de {questions.length} · {Math.round(Object.keys(attempt.answers).length / questions.length * 100)}%</Text>
                    <ProgressBar value={Math.round(Object.keys(attempt.answers).length / questions.length * 100)} />
                  </View>
                  <View style={[layout.diagnosticCard, { borderLeftWidth: 4, borderLeftColor: component.color }]}>
                    <AreaLabel label={component.label} color={component.color} />
                    <Text style={layout.label}>{question.prompt}</Text>
                  </View>
                  <View style={styles.mascotRow}>
                    <QuizNebou subject={component.id} correct={selected ? selected === question.correct : undefined} size={88} />
                    {selected && (
                      <Text aria-live="polite" style={[layout.label, styles.feedback, {
                        color: selected === question.correct ? colors.success : colors.error,
                      }]}>
                        {selected === question.correct ? '¡Correcto!' : 'No es correcto. Aprende de este error'}
                      </Text>
                    )}
                  </View>
                  <View style={styles.grid}>
                    {[0, 2].map(offset => (
                      <View key={offset} style={styles.row}>
                        {options[index].slice(offset, offset + 2).map((option, position) => {
                          const chosen = selected === option.id;
                          const revealed = Boolean(selected) && option.id === question.correct;
                          const feedback = revealed ? styles.correct : chosen ? styles.incorrect : undefined;
                          const status = revealed ? (chosen ? '✓ Tu respuesta' : '✓ Respuesta correcta') : chosen ? '✕ Tu respuesta' : '';
                          return (
                            <Pressable key={option.id} accessibilityRole="button" aria-pressed={chosen}
                              disabled={Boolean(selected) || busy} onPress={() => answer(option.id)}
                              style={({ pressed }) => [styles.option, { backgroundColor: colors.options[offset + position] }, pressed && ui.selected, feedback]}>
                              <Text aria-hidden style={[styles.optionIndex, chosen && styles.chosenIndex]}>{offset + position + 1}</Text>
                              <Text style={[styles.optionText, feedback && { color: colors.correctionText }]}>{option.label}</Text>
                              {status !== '' && <Text style={[ui.caption, { color: colors.correctionText }]}>{status}</Text>}
                            </Pressable>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                  {selected && <ContinueButton disabled={busy} label={index === questions.length - 1 ? 'Ver resultados' : 'Siguiente'} onPress={advance} />}
                </>
              )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = themedStyles(colors => {
  const ui = createUI(colors);
  return StyleSheet.create({
    progressPanel: { backgroundColor: colors.surfaceElevated, padding: space.lg, borderRadius: radius.lg, gap: space.sm },
    progressTitle: { ...ui.title, color: colors.textPrimary },
    progressLabel: { ...ui.caption, color: colors.textPrimary },
    mascotRow: { minHeight: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
    feedback: { flex: 1 },
    grid: { gap: space.sm },
    row: { flexDirection: 'row', gap: space.sm },
    option: { ...ui.card, flex: 1, minWidth: 0, minHeight: 91, padding: space.md, borderRadius: radius.md, gap: space.xs, justifyContent: 'flex-start' },
    optionIndex: { ...ui.caption, alignSelf: 'flex-start', minWidth: 24, borderRadius: radius.sm, overflow: 'hidden',
      paddingHorizontal: space.sm, backgroundColor: colors.surfaceSecondary, color: colors.textPrimary },
    chosenIndex: { backgroundColor: colors.primary, color: colors.primaryText },
    optionText: { ...ui.body, fontSize: size.small, lineHeight: 20 },
    correct: { backgroundColor: colors.correct, borderColor: colors.correct },
    incorrect: { backgroundColor: colors.incorrect, borderColor: colors.incorrect },
  });
});
