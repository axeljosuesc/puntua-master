import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthProvider';
import { bookArtwork, subjectArtwork } from '../components/AcademicArtwork';
import { Action, C, S, VisualPage } from '../components/PuntuaVisualUI';
import { weakestComponent } from '../data/academicPerformance';
import { knowledgeAreas, type KnowledgeArea } from '../data/knowledgeAreas';
import { subjects } from '../data/puntuaVisualMock';
import { loadProfileDiagnostic } from '../data/puntuaVisualProfile';

const modes = ['SIMULACRO GENERAL', 'ESPECIALIDAD', 'MI PUNTO DÉBIL'] as const;

export default function LibroAprendizajeScreen({ area }: { area: KnowledgeArea }) {
  const [index, setIndex] = useState(-1);
  const [comingSoon, setComingSoon] = useState(false);
  const [weakest, setWeakest] = useState<ReturnType<typeof weakestComponent>>();
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState(false);
  const { session } = useAuth();
  const userId = session?.user.id;
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const cover = index < 0;
  const weaknessPage = index === 2;

  useFocusEffect(useCallback(() => {
    if (!weaknessPage) return;
    let active = true;
    setLoading(true);
    setReadError(false);
    void loadProfileDiagnostic(userId).then(({ diagnostic, notice }) => {
      if (!active) return;
      setWeakest(weakestComponent(diagnostic?.results ?? []));
      setReadError(!diagnostic && !!notice);
    }).catch(() => {
      if (!active) return;
      setWeakest(undefined);
      setReadError(true);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId, weaknessPage]));

  const specialty = knowledgeAreas[area];
  const weakness = !loading && weakest ? subjects.find(subject => subject.id === weakest.subject) : undefined;
  const subject = index === 1 ? specialty : weakness;
  const artwork = cover ? bookArtwork.cover : index === 0 ? bookArtwork.general
    : index === 1 ? subjectArtwork[specialty.component] : weakness && subjectArtwork[weakness.id];
  // The source illustrations are portrait. Reserve space for the fixed navigation and controls.
  const artHeight = Math.max(120, Math.min(460, height - insets.top - insets.bottom
    - (cover ? 150 : 284) - Math.max(0, fontScale - 1) * 70));

  function goTo(next: number) {
    setComingSoon(false);
    if (next === 2) setLoading(true);
    setIndex(next);
  }

  return (
    <VisualPage title="Libros" centered>
      <View style={[styles.book, subject && { borderColor: subject.color }]}>
        {!cover && (
          <>
            <Text accessibilityRole="header" style={[S.title, styles.center]}>{modes[index]}</Text>
            {subject && <Text style={[S.strong, styles.center]}>{subject.title}</Text>}
            {weaknessPage && (
              <Text style={[S.small, styles.center]}>
                {loading ? 'Consultando rendimiento…' : weakness && weakest
                  ? `${weakest.rank} · ${weakest.percentage}%`
                  : readError ? 'No se pudo consultar el rendimiento.'
                    : 'Aún no hay resultados para determinar tu punto débil.'}
              </Text>
            )}
          </>
        )}
        {artwork && (
          <Image source={artwork} resizeMode="contain"
            accessible={cover} accessibilityLabel={cover ? 'Portada del Libro de Aprendizaje' : undefined}
            style={{ width: '100%', height: artHeight }} />
        )}
      </View>

      <View style={styles.controls}>
        {cover ? <Action label="EMPEZAR" onPress={() => goTo(0)} /> : (
          <>
            <Text accessibilityLiveRegion="polite" style={[S.small, styles.center]}>{index + 1}/{modes.length}</Text>
            <View style={S.row}>
              <Action label="←" accessibilityLabel={index === 0 ? 'Volver a la portada' : 'Página anterior'}
                secondary onPress={() => goTo(index - 1)} />
              <Action label="EMPEZAR" expand onPress={() => setComingSoon(true)} />
              <Action label="→" accessibilityLabel="Página siguiente"
                secondary disabled={index === modes.length - 1} onPress={() => goTo(index + 1)} />
            </View>
            <Text accessibilityLiveRegion="polite" style={[S.small, styles.center]}>
              {comingSoon ? 'Esta modalidad estará disponible próximamente.' : ' '}
            </Text>
          </>
        )}
      </View>
    </VisualPage>
  );
}

const styles = StyleSheet.create({
  book: { alignSelf: 'center', width: '100%', maxWidth: 500, borderWidth: 1,
    borderRadius: 12, borderColor: C.line, backgroundColor: C.panel, padding: 6, gap: 3 },
  center: { textAlign: 'center' },
  controls: { gap: 4, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
