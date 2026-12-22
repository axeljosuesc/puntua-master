import { QuestionMedia } from '../components/QuestionMedia';
import { Nebou, QuizNebou } from '../components/PrismaArtwork';
import { themedStyles, useTheme } from '../theme/ThemeProvider';
import { Action, RewardLabel, SucreIcon, VisualModal, useVisualStyles } from '../components/PuntuaVisualUI';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ContinueButton, useLayout } from '../components/DiagnosticUI';
import { formatQuizGrade } from '../data/learningQuiz';
import { rankArtwork } from '../components/AcademicArtwork';
import { xpRank } from '../data/learningProgress';
import { components } from '../data/diagnosticComponents';
import { quizModes, type CompletedQuiz } from '../types/quiz';

export default function QuizResultsScreen({ result, onExit }: { result: CompletedQuiz; onExit: () => void }) {
  const S = useVisualStyles();
  const { colors } = useTheme();
  const layout = useLayout();
  const styles = useStyles();
  const [showMissions, setShowMissions] = useState(false);
  const [review, setReview] = useState(false);
  const grade = formatQuizGrade(result.correct, result.total);
  return (
    <>
      <ScrollView key={String(review)} contentContainerStyle={[layout.content, !review && styles.compact]}>
        <Text style={layout.caption}>{quizModes[result.request.mode]}</Text>
        <Text accessibilityRole="header" style={layout.title}>{review ? 'Revisión de respuestas' : 'Evaluación completada'}</Text>
        {review ? result.questions.map((question, index) => {
          const selected = result.answers[question.id];
          const correct = result.correctOptions[question.id];
          const wasCorrect = selected === correct;
          const option = (id: string) => question.options.find(value => value.id === id);
          return (
            <View key={question.id} style={layout.diagnosticCard}>
              <View style={S.row}>
                <QuizNebou subject={question.component} correct={wasCorrect} size={48} />
                <Text style={[layout.caption, S.flex, { color: wasCorrect ? colors.success : colors.error }]}>
                  {index + 1} · {wasCorrect ? '✓ Correcta' : '✕ Incorrecta'}
                </Text>
              </View>
              <Text style={layout.label}>{question.prompt || 'Observa la imagen.'}</Text>
              <QuestionMedia paths={question.images} label="Enunciado" />
              <Text style={layout.body}>Tu respuesta · {option(selected)?.text || 'Alternativa visual'}</Text>
              <QuestionMedia paths={option(selected)?.images} label="Tu respuesta" />
              <Text style={layout.body}>Respuesta correcta · {option(correct)?.text || 'Alternativa visual'}</Text>
              <QuestionMedia paths={option(correct)?.images} label="Respuesta correcta" />
            </View>
          );
        }) : (
          <>
            <View style={layout.diagnosticCard}>
              <View style={[S.row, { justifyContent: 'center', flexWrap: 'wrap' }]}>
                <Nebou pose="celebrating" diameter={72} />
                <Text style={[layout.title, styles.score]}>{grade} / 10</Text>
              </View>
              <Text style={layout.body}>{result.correct} aciertos · {result.incorrect} errores</Text>

            </View>
            {result.progression && <View style={layout.diagnosticCard}>
              <Text style={layout.label}>Experiencia y recompensas</Text>
              <View style={[styles.row, { flexWrap: 'wrap' }]}>
                <Text style={layout.label}>{result.progression.net > 0 ? '+' : ''}{result.progression.net} XP</Text>
                <View style={S.row}><SucreIcon /><Text style={layout.label}>+{result.progression.sucres} Sucres</Text></View>
              </View>
              {result.progression.assisted > 0 && <Text style={layout.caption}>{result.progression.assisted} asistidas</Text>}
              {result.generalRankChange && <View style={styles.row}>
                <Image source={rankArtwork[result.generalRankChange.after]} style={styles.badge} resizeMode="contain" />
                <Text style={[layout.caption, styles.fill]}>Rango general · {result.generalRankChange.before} → {result.generalRankChange.after}</Text>
              </View>}
              {Object.entries(result.progression.changes).map(([id,[before,after]]) => xpRank(before).name !== xpRank(after).name
                && <View key={id} style={styles.row}><Image source={rankArtwork[xpRank(after).name]} style={styles.badge} resizeMode="contain" /><Text style={[layout.caption, styles.fill]}>{components.find(c => c.id === id)?.label} · {xpRank(before).name} → {xpRank(after).name}
                {before < 1000 && after >= 1000 ? ' · Dificultad media desbloqueada' : ''}
                {before < 5000 && after >= 5000 ? ' · Dificultad difícil desbloqueada' : ''}</Text></View>)}
            </View>}
            {!!result.missionRewards?.length && <Action label={`${result.missionRewards.length} ${result.missionRewards.length === 1 ? 'misión completada' : 'misiones completadas'}`}
              onPress={() => setShowMissions(true)} />}
            <Text accessibilityRole="header" style={layout.label}>Rendimiento por componente</Text>
            {result.components.map(item => {
              const subject = components.find(component => component.id === item.component)!;
              return (
                <View key={subject.id} style={styles.row}>
                  <View style={[styles.dot, { backgroundColor: subject.color }]} />
                  <Text style={[layout.body, styles.fill]}>{subject.label}</Text>
                  <Text style={layout.label}>{item.correct}/{item.total}</Text>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
      <VisualModal title="Misiones completadas" visible={showMissions} onClose={() => setShowMissions(false)}>
        <Text style={S.body}>Consulta Misiones para reclamar los premios pendientes.</Text>
        {result.missionRewards?.map((mission, index) => <View key={index} style={S.panel}>
          <Text style={S.strong}>{mission.title}</Text>
          <RewardLabel reward={mission.reward} />
        </View>)}
      </VisualModal>
      <View style={styles.controls}>
        <ContinueButton label={review ? 'Volver al resultado' : 'Revisar respuestas'} onPress={() => setReview(!review)} secondary />
        <ContinueButton label="Volver al Libro" onPress={onExit} />
      </View>
    </>
  );
}

const useStyles = themedStyles(colors => StyleSheet.create({
  compact: { gap: 6, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badge: { width: 26, height: 26 },
  fill: { flex: 1 },
  score: { color: colors.accentText, fontSize: 36, lineHeight: 44 },
  controls: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: 12, gap: 8 },
}));
