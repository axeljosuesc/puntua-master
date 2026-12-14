import { themedStyles } from '../theme/ThemeProvider';
import { StyleSheet, Text, View } from 'react-native';
import { components } from '../data/diagnosticComponents';
import { summarize, type CompletedAttempt } from '../data/diagnostic';
import { ContinueButton, useLayout, ProgressBar } from '../components/DiagnosticUI';
import { Nebou } from '../components/PrismaArtwork';
import { radius, size, space, useUI, createUI } from '../prisma';

const interpretations = ['Prioridad de refuerzo', 'Conviene reforzar', 'Buen desempeño inicial', 'Tres aciertos en esta muestra'];

export default function DiagnosticaResultados({ attempt, busy, onFinish }: {
  attempt: CompletedAttempt; busy: boolean; onFinish: () => void;
}) {
  const layout = useLayout();
  const ui = useUI();
  const styles = useStyles();
  const summary = summarize(attempt);
  return (
    <>
      <Text accessibilityRole="header" style={layout.title}>Resultados del diagnóstico</Text>
      <View style={styles.summary}>
        <View style={styles.summaryRow}>
          <View style={styles.scoreGroup}>
            <Text style={styles.score}>{summary.correct}/15 </Text>
            <Text style={styles.summaryCopy}>{summary.correct} correctas y {summary.incorrect} incorrectas</Text>
          </View>
          <Nebou pose={summary.correct >= 12 ? 'celebrating' : 'coaching'} diameter={104} />
        </View>
        <Text style={styles.rank}>Rango general: {summary.rank}</Text>
        <Text style={styles.summaryCopy}>{summary.correct >= 12 ? '¡Buen comienzo! Sigue practicando para consolidar lo aprendido.'
          : summary.correct >= 7 ? 'Ya tienes una base. Dedica más práctica a las áreas recomendadas.'
            : 'Este es tu punto de partida. Empieza con las áreas recomendadas y avanza a tu ritmo.'}</Text>
      </View>
      <View style={styles.section}>
        <Text accessibilityRole="header" style={layout.label}>Rendimiento por componente</Text>
        <Text style={ui.caption}>Escala de rangos provisional</Text>
      </View>
      {summary.results.map(result => {
        const component = components.find(item => item.id === result.componentId)!;
        return (
          <View key={component.id} style={[layout.diagnosticCard, { borderLeftWidth: 4, borderLeftColor: component.color }]}>
            <Text style={layout.label}>{component.label} - {result.correct}/3  </Text>
            <ProgressBar value={result.percentage} color={component.color} />
            <Text style={ui.caption}>{result.rank}  {interpretations[result.correct]}</Text>
          </View>
        );
      })}
     
      <ContinueButton label={busy ? 'Guardando…' : 'Siguiente'} disabled={busy} onPress={onFinish} />
    </>
  );
}

const useStyles = themedStyles(colors => {
  const ui = createUI(colors);
  return StyleSheet.create({
    summary: { backgroundColor: colors.surfaceElevated, borderRadius: radius.xl, padding: space.lg, gap: space.md },
    summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    scoreGroup: { flex: 1, gap: space.xs },
    score: { ...ui.title, color: colors.reward, fontSize: size.title, lineHeight: 36 },
    summaryCopy: { ...ui.body, color: colors.textPrimary },
    rank: { ...ui.caption, alignSelf: 'flex-start', color: colors.primaryText, backgroundColor: colors.primary,
      overflow: 'hidden', borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs },
    section: { gap: space.xs, marginTop: space.sm },
  });
});
