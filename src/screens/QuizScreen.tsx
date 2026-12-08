import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePreventRemove, type NavigationAction } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../auth/AuthProvider';
import { AreaLabel, ContinueButton, ProgressBar, layout } from '../components/DiagnosticUI';
import { Action, S, VisualModal } from '../components/PuntuaVisualUI';
import { components } from '../data/diagnosticComponents';
import { completedQuiz, questionCount } from '../data/learningQuiz';
import { finishQuiz, startQuiz } from '../data/questionBankRepository';
import { archiveQuiz, readQuizDraft, readQuizIdentity, saveQuizDraft, type QuizIdentity } from '../data/quizAttemptRepository';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';
import { prisma } from '../prisma';
import { optionIds, quizModes, type CompletedQuiz, type OptionId, type QuizAttempt } from '../types/quiz';
import QuizResultsScreen from './QuizResultsScreen';

export default function QuizScreen({ route, navigation }: NativeStackScreenProps<VisualStackRoutes, 'Quiz'>) {
  const request = route.params;
  const userId = useAuth().session?.user.id;
  const [attempt, setAttempt] = useState<QuizAttempt>();
  const [selected, setSelected] = useState<OptionId>();
  const [result, setResult] = useState<CompletedQuiz>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [confirmExit, setConfirmExit] = useState<NavigationAction>();
  const [exit, setExit] = useState<NavigationAction>();
  const lock = useRef(false);
  const identity = useRef<QuizIdentity>(undefined);
  const fresh = useRef<QuizAttempt>(undefined);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const run = useCallback(async (operation: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo completar la operación.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  const load = useCallback(() => {
    void run(async () => {
      const owner = await readQuizIdentity(userId);
      const saved = await readQuizDraft(owner, request);
      const opened = saved ?? fresh.current ?? await startQuiz(request, owner.guest);
      fresh.current = opened;
      if (!saved) await saveQuizDraft(owner, request, opened);
      identity.current = owner;
      fresh.current = undefined;
      setAttempt(opened);
    });
  }, [request, run, userId]);

  useEffect(load, [load]);

  usePreventRemove(!exit && (busy || (!!attempt && !result)), ({ data }) => {
    if (!lock.current && attempt) setConfirmExit(data.action);
  });

  useEffect(() => {
    if (exit) navigation.dispatch(exit);
  }, [exit, navigation]);

  const answered = attempt ? Object.keys(attempt.answers).length : 0;
  const question = attempt?.questions[answered];
  const subject = question && components.find(component => component.id === question.component);

  function advance() {
    const owner = identity.current;
    if (!owner || !attempt || (!selected && answered < questionCount)) return;
    void run(async () => {
      const next = selected && question
        ? { ...attempt, answers: { ...attempt.answers, [question.id]: selected } } : attempt;
      if (next !== attempt) {
        await saveQuizDraft(owner, request, next);
        setSelected(undefined);
        setAttempt(next);
        scroll.current?.scrollTo({ y: 0, animated: false });
      }
      if (Object.keys(next.answers).length === questionCount) {
        const completed = completedQuiz(next, request, await finishQuiz(next));
        await archiveQuiz(owner, completed);
        setResult(completed);
      }
    });
  }

  return (
    <SafeAreaView style={layout.page}>
      <StatusBar style="dark" />
      {result ? <QuizResultsScreen result={result} onExit={() => navigation.goBack()} /> : (
        <>
          <View style={[styles.frame, styles.header]}>
            <View style={S.row}>
              <Action label="←" accessibilityLabel="Volver al Libro" onPress={() => navigation.goBack()} disabled={busy} />
              <Text accessibilityRole="header" style={[layout.label, S.flex]}>{quizModes[request.mode]}</Text>
              {attempt && <Text accessibilityLiveRegion="polite" style={layout.caption}>
                {Math.min(answered + 1, questionCount)}/{questionCount}
              </Text>}
            </View>
            {attempt && <ProgressBar value={Math.round(answered * 100 / questionCount)} />}
          </View>

          <ScrollView ref={scroll} style={S.flex} contentContainerStyle={[styles.frame, styles.body]}>
            {error !== '' && <Text accessibilityRole="alert" style={layout.error}>{error}</Text>}
            {busy && !question && <View style={S.row}>
              <ActivityIndicator color={prisma.accentInk} />
              <Text style={layout.body}>{attempt ? 'Validando y guardando el resultado…' : 'Cargando preguntas…'}</Text>
            </View>}
            {question && subject && (
              <>
                <View style={[layout.diagnosticCard, styles.prompt, { borderLeftColor: subject.color }]}>
                  <View style={styles.metadata}>
                    <AreaLabel label={subject.label} color={subject.color} />
                    {!!question.difficulty?.trim() && <Text style={layout.caption}>{question.difficulty}</Text>}
                  </View>
                  <Text style={layout.label}>{question.prompt}</Text>
                </View>
                {question.options.map((option, index) => (
                  <Pressable key={question.id + ':' + option.id} accessibilityRole="radio"
                    accessibilityState={{ checked: selected === option.id, disabled: busy }} disabled={busy}
                    onPress={() => setSelected(option.id)}
                    style={[layout.card, styles.option, selected === option.id && styles.selected]}>
                    <Text style={styles.letter}>{optionIds[index]}</Text>
                    <Text style={[layout.body, S.flex]}>{option.text}</Text>
                  </Pressable>
                ))}
              </>
            )}
          </ScrollView>

          <View style={[styles.frame, styles.footer]}>
            {question ? <ContinueButton label={answered === questionCount - 1 ? 'FINALIZAR EVALUACIÓN' : 'CONTINUAR'}
              disabled={!selected} busy={busy} onPress={advance} />
              : !busy && <ContinueButton label={attempt ? 'Reintentar guardado' : 'Reintentar carga'}
                onPress={attempt ? advance : load} />}
          </View>
        </>
      )}
      {confirmExit && <VisualModal title="¿Deseas salir de la evaluación?" visible onClose={() => setConfirmExit(undefined)}
        actions={<>
          <Action label="CONTINUAR EVALUACIÓN" onPress={() => setConfirmExit(undefined)} />
          <Action label="SALIR" secondary onPress={() => { setExit(confirmExit); setConfirmExit(undefined); }} />
        </>}>
        <Text style={S.body}>Tu evaluación todavía no ha terminado. Puedes retomarla desde el Libro.</Text>
      </VisualModal>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 12 },
  header: { paddingVertical: 8, gap: 8 },
  body: { paddingVertical: 8, gap: 8 },
  footer: { paddingVertical: 8 },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  prompt: { borderLeftWidth: 4, padding: 12 },
  option: { ...S.row, padding: 9, minHeight: 46, borderRadius: 12 },
  selected: { backgroundColor: prisma.violet, borderColor: prisma.accentInk },
  letter: { ...layout.caption, minWidth: 24, color: prisma.obsidian, backgroundColor: prisma.lavender,
    textAlign: 'center', borderRadius: 4, overflow: 'hidden' },
});
