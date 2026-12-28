import { sound } from '../utils/sounds';
import { Nebou, QuizNebou } from '../components/PrismaArtwork';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { prismaPalette } from '../theme/colors';
import { componentXp, generalRankTransition, loadLearningProgress, xpRank } from '../data/learningProgress';
import { useMissions } from '../context/MissionProvider';
import { interaction as haptic } from '../utils/interaction';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { usePreventRemove, type NavigationAction } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../auth/AuthProvider';
import { AreaLabel, ContinueButton, ProgressBar, createLayout, useLayout } from '../components/DiagnosticUI';
import { Action, PuntuaHeader, VisualModal, useVisualStyles, createVisualStyles } from '../components/PuntuaVisualUI';
import { components } from '../data/diagnosticComponents';
import { completedQuiz, questionCount } from '../data/learningQuiz';
import { ItemBadge } from '../components/ItemBadge';
import { useEconomy } from '../context/EconomyProvider';
import { abandonQuiz, finishQuiz, quizStep, startQuiz } from '../data/questionBankRepository';
import { archiveQuiz, readQuizDraft, readQuizIdentity, saveQuizDraft, type QuizIdentity } from '../data/quizAttemptRepository';
import type { VisualStackRoutes } from '../navigation/PuntuaVisualNavigator';
import { optionIds, quizModes, type CompletedQuiz, type OptionId, type QuizAttempt } from '../types/quiz';
import QuizResultsScreen from './QuizResultsScreen';

const answerColors = ['#FF746E', '#4B99FF', '#5BD68A', '#FFAF45'] as const;
const boosters = [['xp_boost_2', 2], ['xp_boost_3', 3]] as const;

export default function QuizScreen({ route, navigation }: NativeStackScreenProps<VisualStackRoutes, 'Quiz'>) {
  const S = useVisualStyles();
  const { colors, mode } = useTheme();
  const layout = useLayout();
  const styles = useStyles();
  const { height, width } = useWindowDimensions();
  const economy = useEconomy();
  const { refresh: refreshMissions } = useMissions();
  const [booster, setBooster] = useState<number>();
  const request = route.params;
  const userId = useAuth().session?.user.id;
  const [attempt, setAttempt] = useState<QuizAttempt>();
  const [selected, setSelected] = useState<OptionId>();
  const [result, setResult] = useState<CompletedQuiz>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(!userId);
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
      void sound('notification');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  const load = useCallback(() => {
    if (userId && booster === undefined) return;
    void run(async () => {
      const owner = await readQuizIdentity(userId);
      const local = await readQuizDraft(owner, request);
      const saved = owner.guest || (local && (local.booster === undefined
        || Object.keys(local.answers).length === questionCount)) ? local : null;
      let opened = saved ?? fresh.current ?? await startQuiz(request, owner.guest, booster);
      if (opened.booster || opened.feedbackMode) {
        const restored = await quizStep(opened, request, '', 'restore');
        opened = { ...restored, seen: local?.id === restored.id ? local.seen : undefined };
      } else if (!saved) {
        opened = { ...opened, feedbackMode: true };
      }
      if (!saved && request.mode === 'general' && Object.keys(opened.answers).length === 0) void sound('simulacro', opened.id + ':start');
      fresh.current = opened;
      await saveQuizDraft(owner, request, opened);
      identity.current = owner;
      fresh.current = undefined;
      setAttempt(opened);
    });
  }, [request, run, userId, booster]);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  usePreventRemove(!exit && (busy || (!!attempt && !result)), ({ data }) => {
    if (!lock.current && attempt) setConfirmExit(data.action);
  });

  useEffect(() => {
    if (exit) navigation.dispatch(exit);
  }, [exit, navigation]);

  const answered = attempt ? Object.keys(attempt.answers).length : 0;
  const feedback = attempt?.feedback && (attempt.seen ?? 0) < answered ? attempt.feedback : undefined;
  const position = feedback ? answered - 1 : answered;
  const question = attempt?.questions[position];
  const selectedAnswer = question ? attempt?.answers[question.id] ?? selected : undefined;
  const subject = question && components.find(component => component.id === question.component);

  function assist(action: 'fifty_fifty' | 'skip_question') {
    const owner = identity.current;
    if (!owner || !attempt || !question || feedback) return;
    void run(async () => {
      const next = await quizStep(attempt, request, question.id, action);
      void haptic('reward', attempt.id + ':' + question.id + ':' + action);
      const updated = { ...next, seen: answered };
      setAttempt(updated);
      setSelected(undefined);
      economy.retry();
      await saveQuizDraft(owner, request, updated);
    });
  }

  function advance() {
    const owner = identity.current;
    if (!owner || !attempt || (!selected && !feedback && answered < questionCount)) return;
    void run(async () => {
      if (feedback && answered < questionCount) {
        const acknowledged = { ...attempt, seen: answered };
        await saveQuizDraft(owner, request, acknowledged);
        setAttempt(acknowledged);
        scroll.current?.scrollTo({ y: 0, animated: false });
        return;
      }
      const next = !feedback && selected && question
        ? attempt.feedbackMode ? { ...await quizStep(attempt, request, question.id, 'answer', selected), seen: answered }
          : { ...attempt, answers: { ...attempt.answers, [question.id]: selected } } : attempt;
      if (next !== attempt) {
        setSelected(undefined);
        setAttempt(next);
        await saveQuizDraft(owner, request, next);
        scroll.current?.scrollTo({ y: 0, animated: false });
        if (next.feedback) {
          void haptic(selected === next.feedback.correct ? 'correct' : 'incorrect', next.id + ':' + next.feedback.question);
          return;
        }
      }
      if (Object.keys(next.answers).length === questionCount) {
        const completed = completedQuiz(next, request, await finishQuiz(next));
        const changes = completed.progression?.changes;
        const progress = changes ? await loadLearningProgress().catch(() => undefined) : undefined;
        const general = progress && changes ? generalRankTransition(componentXp(progress), changes) : undefined;
        if (general && general.before.level !== general.after.level) {
          completed.generalRankChange = { before: general.before.name, after: general.after.name };
        }
        await archiveQuiz(owner, completed);
        if (changes && Object.values(changes).some(([before, after]) => xpRank(after).minimum > xpRank(before).minimum)) {
          void haptic('promotion', completed.id + ':promotion');
        } else if (completed.missionRewards?.length) {
          void sound('mission', completed.id + ':mission');
        } else {
          void sound('completed', completed.id + ':completed');
        }
        setResult(completed);
        economy.retry();
        if (userId) void refreshMissions();
      }
    });
  }

  return (
    <SafeAreaView style={layout.page}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <PuntuaHeader />
      {result ? <QuizResultsScreen result={result} onExit={() => navigation.goBack()} /> : (
        <>
          <View style={[styles.frame, styles.header]}>
            <View style={S.row}>
              <Action label="←" accessibilityLabel="Volver al Libro" onPress={() => navigation.goBack()} disabled={busy} />
              <Text accessibilityRole="header" style={[layout.label, S.flex]}>{quizModes[request.mode]}</Text>
              {attempt && <Text accessibilityLiveRegion="polite" style={layout.caption}>
                {Math.min(position + 1, questionCount)}/{questionCount}
              </Text>}
            </View>
            {attempt && <ProgressBar value={Math.round(answered * 100 / questionCount)} />}
          </View>

          <ScrollView ref={scroll} style={S.flex} contentContainerStyle={[styles.frame, styles.body]}>
            {error !== '' && <Text accessibilityRole="alert" style={layout.error}>{error}</Text>}
            {busy && !question && <View style={S.row}>
              <ActivityIndicator color={colors.accentText} />
              <Text style={layout.body}>{attempt ? 'Validando y guardando el resultado…' : 'Cargando preguntas…'}</Text>
            </View>}
            {userId && booster === undefined && (
              <View style={[layout.diagnosticCard, styles.boosterPanel]}>
                <View style={styles.boosterArt}>
                  <Nebou pose="learning" diameter={Math.min(290, width * 0.7, height * 0.38)} />
                </View>
                <Text accessibilityRole="header" style={[layout.title, styles.center]}>
                  ¿Deseas utilizar un potenciador de XP?
                </Text>
                <View style={styles.boosterRow}>
                  <View style={styles.boosterChoice}>
                    <Action label="Sin potenciador" accessibilityLabel="Continuar o reanudar sin potenciador"
                      secondary tactile={false} onPress={() => { void haptic('selection'); setBooster(1); }} />
                  </View>
                  {boosters.map(([item, multiplier]) => {
                    const quantity = economy.state?.inventory[item];
                    return (
                      <View key={item} style={styles.boosterChoice}>
                        <View style={styles.boosterArt}><ItemBadge item={item} /></View>
                        <Action label={`XP ×${multiplier} (${quantity ?? '—'})`}
                          accessibilityLabel={`Potenciador de XP por ${multiplier}, ${quantity ?? 'cantidad sin cargar'} disponibles`}
                          disabled={!quantity} tactile={false}
                          onPress={() => { void haptic('selection'); setBooster(multiplier); }} />
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
            {question && subject && (
              <>
                <View style={[layout.diagnosticCard, styles.prompt, { borderLeftColor: subject.color }]}>
                  <View style={S.row}>
                    <QuizNebou subject={question.component} size={height < 700 ? 82 : 100}
                      correct={feedback?.question === question.id && attempt?.assistance?.[question.id]?.item !== 'skip_question'
                        ? selectedAnswer === feedback.correct : undefined} />
                    <View style={S.flex}>
                      <AreaLabel label={subject.label} color={subject.color} />
                      {!!question.difficulty?.trim() && <Text style={layout.caption}>{question.difficulty}</Text>}
                    </View>
                  </View>
                  <Text style={layout.label}>{question.prompt}</Text>
                </View>
                {!!userId && !!attempt?.booster && <View style={styles.metadata}>
                  <Text style={layout.caption}>XP ×{attempt.booster}</Text>
                  {(['fifty_fifty','skip_question'] as const).map(item => <View key={item} style={S.row}><ItemBadge item={item} /><Action secondary
                    label={(item === 'fifty_fifty' ? '50/50' : 'Saltar') + ' · ' + (economy.state?.inventory[item] ?? 0)}
                    disabled={busy || !!feedback || !!attempt.assistance?.[question.id] || !economy.state?.inventory[item]}
                    tactile={false} onPress={() => assist(item)} /></View>)}
                </View>}
                {feedback && <Text accessibilityLiveRegion="polite" style={[layout.label, { color: selectedAnswer === feedback.correct ? colors.success : colors.error }]}>
                  {attempt?.assistance?.[question.id]?.item === 'skip_question' ? 'Respuesta automática.'
                    : selectedAnswer === feedback.correct ? '¡Respuesta correcta!' : 'Respuesta incorrecta.'}
                </Text>}
                <View style={styles.options} accessibilityRole="radiogroup">
                {question.options.map((option, index) => {
                  if (attempt?.assistance?.[question.id]?.hidden.includes(option.id)) return null;
                  const correct = feedback?.correct === option.id;
                  const incorrect = !!feedback && !correct && selectedAnswer === option.id;
                  const tone = correct ? colors.correct : incorrect ? colors.incorrect : answerColors[index];
                  const checked = !feedback && selected === option.id;
                  return (
                  <Pressable key={question.id + ':' + option.id} accessibilityRole="radio"
                    accessibilityLabel={`${optionIds[index]}. ${option.text}${correct ? " · Correcta" : incorrect ? " · Incorrecta" : ""}`}
                    accessibilityState={{ checked: selectedAnswer === option.id, disabled: busy || !!feedback }} disabled={busy || !!feedback}
                    onPress={() => { void haptic('selection'); setSelected(option.id); }}
                    style={[styles.option, { backgroundColor: tone }, checked && styles.selected]}>
                    <Text accessible={false} style={[styles.letter, checked && styles.selectedLetter]}>{correct ? '✓' : incorrect ? '✕' : optionIds[index]}</Text>
                    <Text style={[layout.body, S.flex, { color: correct || incorrect ? colors.correctionText : prismaPalette.obsidian }]}>{option.text}</Text>
                  </Pressable>
                  );
                })}
                </View>
              </>
            )}
          </ScrollView>

          <View style={[styles.frame, styles.footer]}>
            {question ? <ContinueButton label={feedback ? answered === questionCount ? 'FINALIZAR EVALUACIÓN' : 'CONTINUAR'
                : attempt?.feedbackMode ? 'COMPROBAR RESPUESTA' : answered === questionCount - 1 ? 'FINALIZAR EVALUACIÓN' : 'CONTINUAR'}
              disabled={!selected && !feedback} tactile={!!feedback ? answered < questionCount : !attempt?.feedbackMode} busy={busy} onPress={advance} />
              : !busy && (!userId || booster !== undefined) && <ContinueButton label={attempt ? 'Finalizar evaluación' : 'Reintentar carga'}
                onPress={attempt ? advance : load} />}
          </View>
        </>
      )}
      {confirmExit && <VisualModal title="¿Deseas salir de la evaluación?" visible onClose={() => setConfirmExit(undefined)}
        actions={<>
          <Action label="CONTINUAR EVALUACIÓN" onPress={() => setConfirmExit(undefined)} />
          {!!attempt?.booster && <Action label="ABANDONAR INTENTO" secondary onPress={() => {
            void run(async () => { await abandonQuiz(attempt.id); economy.retry(); setExit(confirmExit); setConfirmExit(undefined); });
          }} />}
          <Action label="SALIR" secondary onPress={() => { setExit(confirmExit); setConfirmExit(undefined); }} />
        </>}>
        <Text style={S.body}>Tu evaluación todavía no ha terminado. Puedes retomarla desde el Libro.</Text>
      </VisualModal>}
    </SafeAreaView>
  );
}


const useStyles = themedStyles(colors => {
  const layout = createLayout(colors);
  const S = createVisualStyles(colors);
  return StyleSheet.create({
    frame: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 12 },
    header: { paddingVertical: 8, gap: 8 },
    body: { flexGrow: 1, paddingVertical: 8, gap: 8 },
    center: { textAlign: 'center' },
    boosterPanel: { flexGrow: 1, justifyContent: 'center', gap: 18, borderRadius: 24 },
    boosterArt: { alignItems: 'center' },
    boosterRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
    boosterChoice: { flex: 1, minWidth: 0, gap: 6 },
    footer: { paddingVertical: 8 },
    metadata: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
    prompt: { borderLeftWidth: 4, padding: 12 },
    options: { flexGrow: 1, gap: 8 },
    option: { ...S.row, flexGrow: 1, paddingHorizontal: 12, paddingVertical: 10, minHeight: 58,
      borderRadius: 8, borderWidth: 3, borderColor: 'transparent' },
    selected: { borderColor: prismaPalette.obsidian },
    selectedLetter: { backgroundColor: prismaPalette.obsidian, color: prismaPalette.crystal },
    letter: { ...layout.caption, minWidth: 24, color: colors.textPrimary, backgroundColor: colors.surfaceSecondary,
      textAlign: 'center', borderRadius: 4, overflow: 'hidden' },
  });
});
