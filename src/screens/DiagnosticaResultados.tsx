import { Text, View } from 'react-native';
import { components } from '../data/diagnosticComponents';
import { summarize, type CompletedAttempt } from '../data/diagnostic';
import { ContinueButton, layout, NebouPlaceholder, ProgressBar } from '../components/DiagnosticUI';

const interpretations = ['Prioridad de refuerzo', 'Conviene reforzar', 'Buen desempeño inicial', 'Tres aciertos en esta muestra'];

export default function DiagnosticaResultados({ attempt, busy, onFinish }: {
  attempt: CompletedAttempt; busy: boolean; onFinish: () => void;
}) {
  const summary = summarize(attempt);
  return (
    <>
      <Text accessibilityRole="header" style={layout.title}>Resultados del diagnóstico</Text>
      <NebouPlaceholder expression={summary.correct >= 12 ? 'happy' : 'encouraging'} />
      <View style={layout.card}>
        <Text style={layout.title}>{summary.correct}/15 · {summary.percentage}%</Text>
        <Text style={layout.body}>{summary.correct} correctas · {summary.incorrect} incorrectas</Text>
        <Text style={layout.label}>Rango general · {summary.rank}</Text>
        <Text style={layout.body}>{summary.correct >= 12 ? '¡Buen comienzo! Sigue practicando para consolidar lo aprendido.'
          : summary.correct >= 7 ? 'Ya tienes una base. Dedica más práctica a las áreas recomendadas.'
            : 'Este es tu punto de partida. Empieza con las áreas recomendadas y avanza a tu ritmo.'}</Text>
      </View>
      <Text style={layout.label}>Rendimiento por componente · Escala de rangos provisional</Text>
      {summary.results.map(result => {
        const component = components.find(item => item.id === result.componentId)!;
        return (
          <View key={component.id} style={[layout.card, { borderLeftWidth: 5, borderLeftColor: component.color }]}>
            <Text style={layout.label}>{component.label} · {result.correct}/3 · {result.percentage}%</Text>
            <ProgressBar value={result.percentage} color={component.color} />
            <Text style={layout.body}>{result.rank} · {interpretations[result.correct]}</Text>
          </View>
        );
      })}
      <Text style={layout.label}>Recomendaciones iniciales</Text>
      {summary.recommendations.length === 0 && <Text style={layout.body}>Continúa con una práctica mixta para ampliar la evaluación.</Text>}
      {summary.recommendations.map(({ componentId, reason }) => {
        const component = components.find(item => item.id === componentId)!;
        return (
          <View key={componentId} style={[layout.card, { borderLeftWidth: 5, borderLeftColor: component.color }]}>
            <Text style={layout.label}>{component.label}</Text><Text style={layout.body}>{reason}</Text>
          </View>
        );
      })}
      <ContinueButton label={busy ? 'Guardando…' : 'Siguiente'} disabled={busy} onPress={onFinish} />
    </>
  );
}
