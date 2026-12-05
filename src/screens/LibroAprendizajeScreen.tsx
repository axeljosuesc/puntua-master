import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { knowledgeAreas, type KnowledgeArea } from '../data/knowledgeAreas';
import { Action, C, S, VisualPage } from '../components/PuntuaVisualUI';

const pages = [
  { title: 'GENERAL', description: 'Evalúa tus conocimientos en los cinco componentes académicos de PUNTUA.' },
  { title: 'ESPECIALIDAD', description: 'Refuerza tus conocimientos en el área seleccionada para tu preparación universitaria.' },
  { title: 'MI PUNTO DÉBIL', description: 'Refuerza los conocimientos que necesitas mejorar según tu rendimiento académico.' },
  { title: 'SIMULACRO', description: 'Prepárate para tu examen mediante una evaluación integral.' },
];

export default function LibroAprendizajeScreen({ area }: { area: KnowledgeArea }) {
  const [index, setIndex] = useState<number | null>(null);
  const { height, fontScale } = useWindowDimensions();
  const page = index === null ? undefined : pages[index];
  const subject = knowledgeAreas[area];

  return (
    <VisualPage title="Libros" centered>
      <View style={[styles.book, { maxWidth: Math.max(300, Math.min(620, (height - 230) * 16 / 9)) },
        fontScale > 1.3 && { aspectRatio: undefined, paddingVertical: 20 },
        index === 1 && { borderColor: subject.color, borderLeftColor: subject.color }]}>
        <Text accessibilityRole="header" style={[S.title, styles.title]}>
          {page?.title ?? 'EL CAMINO DEL CONOCIMIENTO'}
        </Text>
        <Text style={[S.body, styles.description]}>
          {page?.description ?? 'Tu preparación universitaria comienza aquí.'}
        </Text>
        {index === 1 && (
          <View style={[S.row, { alignSelf: 'center' }]}>
            <View style={{ width: 8, height: 14, backgroundColor: subject.color, borderRadius: 3 }} />
            <Text style={[S.strong, { flexShrink: 1 }]}>Área de conocimiento: {subject.title}</Text>
          </View>
        )}
      </View>
      <View style={styles.controls}>
        {index === null ? <Action label="COMENZAR" onPress={() => setIndex(0)} /> : (
          <>
            <View style={S.row}>
              <Action label="Anterior" expand secondary disabled={index === 0}
                onPress={() => setIndex(Math.max(0, index - 1))} />
              <Text accessibilityLiveRegion="polite" style={S.strong}>{index + 1} / {pages.length}</Text>
              <Action label="Siguiente" expand disabled={index === pages.length - 1}
                onPress={() => setIndex(Math.min(pages.length - 1, index + 1))} />
            </View>
            <View style={S.row}>
              <Action label="Empezar · Próximamente" expand disabled />
              <Action label="Cerrar libro" expand secondary onPress={() => setIndex(null)} />
            </View>
          </>
        )}
      </View>
    </VisualPage>
  );
}

const styles = StyleSheet.create({
  book: { alignSelf: 'center', width: '100%', aspectRatio: 16 / 9, borderWidth: 1,
    borderLeftWidth: 8, borderRadius: 12, borderColor: C.violet, backgroundColor: C.panel,
    justifyContent: 'center', paddingHorizontal: 14, gap: 6 },
  title: { textAlign: 'center', color: C.crystal },
  description: { textAlign: 'center' },
  controls: { gap: 6, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
