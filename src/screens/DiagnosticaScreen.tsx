import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import { Sora_800ExtraBold } from '@expo-google-fonts/sora/800ExtraBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ContinueButton, layout, NebouPlaceholder, ProgressBar } from '../components/DiagnosticUI';
import { brand, components } from '../data/diagnosticComponents';
import { questions, type OptionId } from '../data/DiagnosticaQuestions';
import { createAttempt, loadDiagnostic, saveAttempt, saveDraft, type Attempt, type CompletedAttempt, type PriorKnowledge } from '../data/diagnostic';
import PriorKnowledgeScreen from './PriorKnowledgeScreen';
import DiagnosticaResultados from './DiagnosticaResultados';

const colors = ['#59369D', '#1750AA', '#A44714', '#126C73'];
const correctColor = '#11754A';
const incorrectColor = '#AC2637';

function shuffle<T>(values: T[]) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export default function DiagnosticaScreen({ userId, onFinish }: { userId?: string; onFinish: () => void }) {
  useFonts({ Sora_800ExtraBold, Inter_400Regular, Inter_700Bold });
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
    });
  }

  function advance() {
    if (!attempt || !selected || pending.current) return;
    if (index === questions.length - 1) {
      void persist(async () => {
        const result = { ...attempt, completedAt: new Date().toISOString() };
        await saveDraft(result);
        setCompleted(result);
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
        {loading ? <ActivityIndicator color={brand.university} />
          : completed ? <DiagnosticaResultados attempt={completed} busy={busy} onFinish={() => {
            void persist(async () => {
              await saveAttempt(completed, userId);
              onFinish();
            });
          }} />
            : !attempt ? <PriorKnowledgeScreen busy={busy} onStart={start} />
              : (
                <>
                  <Text accessibilityRole="header" style={layout.title}>Evaluación diagnóstica</Text>
                  <Text style={layout.label}>Pregunta {index + 1} de {questions.length} · {Math.round(Object.keys(attempt.answers).length / questions.length * 100)}%</Text>
                  <ProgressBar value={Math.round(Object.keys(attempt.answers).length / questions.length * 100)} />
                  <View style={[layout.card, { borderLeftWidth: 5, borderLeftColor: component.color }]}>
                    <Text style={layout.label}>{component.label}</Text>
                    <Text style={layout.body}>{question.prompt}</Text>
                  </View>
                  <NebouPlaceholder expression={!selected ? 'neutral' : selected === question.correct ? 'happy' : 'encouraging'} />
                  {selected && (
                    <Text aria-live="polite" style={layout.label}>
                      {selected === question.correct ? '¡Correcto!' : 'No es correcto. Aprende de este error'}
                    </Text>
                  )}
                  <View style={styles.grid}>
                    {[0, 2].map(offset => (
                      <View key={offset} style={styles.row}>
                        {options[index].slice(offset, offset + 2).map((option, position) => {
                          const chosen = selected === option.id;
                          const revealed = Boolean(selected) && option.id === question.correct;
                          const color = revealed ? correctColor : chosen ? incorrectColor : colors[offset + position];
                          const status = revealed ? (chosen ? '✓ Tu respuesta' : '✓ Respuesta correcta') : chosen ? '✕ Tu respuesta' : '';
                          return (
                            <Pressable key={option.id} accessibilityRole="button" aria-pressed={chosen}
                              disabled={Boolean(selected) || busy} onPress={() => answer(option.id)}
                              style={[styles.option, { backgroundColor: color }]}>
                              <Text style={styles.optionText}>{option.label}</Text>
                              {status !== '' && <Text style={styles.optionText}>{status}</Text>}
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

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, minHeight: 80, padding: 12, borderRadius: 12, justifyContent: 'center', gap: 6 },
  optionText: { color: brand.white, fontSize: 15, fontFamily: 'Inter_700Bold' },
});
